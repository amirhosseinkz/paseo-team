import { execFile, spawn } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { assess } from "../shared/review";
import { unsafeNote, reviewPlan, planForTask } from "../shared/plan";
import { assignment, providerMode, handoffSignal } from "../shared/flow";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, open, unlink, rmdir, rename, realpath, stat, lstat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, isAbsolute, resolve as absolute } from "node:path";
import { promisify } from "node:util";
import type {
  PluginHandlerContext,
  PluginServerContext,
} from "@getpaseo/plugin/server";
import { z } from "zod";
import {
  managed, type ManagedStatus,
  checkoutStatus,
  type CheckoutStatus,
  startAssignment,
  sessionMetrics,
  capacity,
  quotaAlerts,
  attachThread,
  deskLinks,
  boardPrefix,
  boardStages,
  boardList,
  boardCreate,
  boardUpdate,
  boardShow,
  boardComment,
  writerStatus,
  inboxNote,
  reviewContext, releaseDecision,
} from "../shared/board";

const defaultExecutable = join(
  homedir(),
  ".paseo/plugin-data/tasks/bin/paseo-tasks",
);
const execute = promisify(execFile);
async function cli(args: string[], threadId?: string): Promise<unknown> {
  const bridge = process.env.PASEO_TASKS_BRIDGE_FILE;
  // Tasks installs its wrapper beside the bridge under bin/. A standalone
  // bridge override can also be used with the default installation.
  const custom =
    bridge && join(dirname(absolute(bridge)), "bin", "paseo-tasks");
  const executable = custom && existsSync(custom) ? custom : defaultExecutable;
  const options = {
    shell: false,
    timeout: 12000,
    env: {
      HOME: homedir(),
      ...(threadId ? { PASEO_AGENT_ID: threadId } : {}),
      PATH:
        "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:" +
        (process.env.PATH || ""),
      ...(bridge ? { PASEO_TASKS_BRIDGE_FILE: absolute(bridge) } : {}),
    },
  };
  // Tasks exits before long pipes drain. A regular descriptor makes stdout
  // synchronous on POSIX. Unlink it before the CLI receives any task data.
  if (args[0] === "list" || args[0] === "show" || args[0] === "context") {
    const path = join(tmpdir(), "paseo-" + randomUUID());
    const output = await open(path, "wx+", 0o600);
    try {
      await unlink(path);
      await new Promise<void>((ok, fail) => {
        const child = spawn(executable, args, {
          ...options,
          stdio: ["ignore", output.fd, "ignore"],
        });
        child.once("error", fail);
        child.once("close", (code) => (code === 0 ? ok() : fail(new Error())));
      });
      const { size } = await output.stat();
      if (size > 8 * 1024 * 1024) throw new Error();
      const data = Buffer.alloc(size);
      const { bytesRead } = await output.read(data, 0, size, 0);
      if (bytesRead !== size) throw new Error();
      return JSON.parse(data.toString("utf8"));
    } finally {
      await output.close();
    }
  }
  const { stdout } = await execute(executable, args, {
    ...options,
    encoding: "utf8",
  });
  return JSON.parse(stdout);
}

const directory = z.object({
  projects: z
    .array(
      z.object({
        id: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/),
        name: z.string().optional(),
        prefix: boardPrefix,
        linkedBbProjectId: z.string().nullable(),
        stages: boardStages,
        autoStartPresetId: z.string().nullable(),
      }),
    )
    .max(5000),
});
type Project = z.infer<typeof directory>["projects"][number];
const rawTask = boardCreate.output.extend({
  parentTaskId: z.string().nullable().optional(),
  idea: z.boolean().optional(),
  id: z.string().min(1),
  projectId: z.string().min(1),
  title: z.string().transform((s) => s.slice(0, 200)),
  description: z.string().transform((s) => s.slice(0, 4000)),
});
const result = z.object({ task: rawTask });
const page = z.object({
  tasks: z.array(rawTask).max(100),
  nextCursor: z.string().nullable(),
});
const detail = result.extend({
  taskThreads: z
    .array(
      z.object({
        taskId: z.string(),
        threadId: z.string(),
        workspaceId: z.string().nullable().optional(),
      }),
    )
    .optional(),
  comments: z.array(
    z.object({
      taskId: z.string(),
      body: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
const receipt = z.object({ comment: z.object({ taskId: z.string() }) });

async function guarded<T>(action: () => Promise<T>) {
  try {
    return await action();
  } catch {
    throw new Error("Task board request failed. Refresh before retrying.");
  }
}

export function registerBoard(
  server: PluginServerContext,
  run = cli,
  receiptDir = join(homedir(), ".local", "state", "paseo-team-kit", "starts"),
) {
  const active = new Set<string>();
  function file(id: string) {
    return join(receiptDir, createHash("sha256").update(id).digest("hex"));
  }
  async function pending(id: string) {
    try {
      return z
        .string()
        .uuid()
        .parse(await readFile(file(id), "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw e;
    }
  }
  async function exclusive<T>(key: string, fn: () => Promise<T>) {
    if (active.has(key)) throw Error();
    active.add(key);
    try {
      return await fn();
    } finally {
      active.delete(key);
    }
  }

  const call = (...args: string[]) => run([...args, "--json"]);
  async function link(
    projectId: string,
  ): Promise<Project | "unlinked" | "ambiguous"> {
    const { projects } = directory.parse(await call("project", "list"));
    const matches = projects.filter((p) => p.linkedBbProjectId === projectId);
    if (!matches.length) return "unlinked";
    if (matches.length > 1) return "ambiguous";
    const project = matches[0];
    // The CLI also resolves --project by name or prefix. Reject collisions.
    const address = project.id.toUpperCase();
    if (
      projects.some(
        (p) =>
          p !== project &&
          (p.id.toUpperCase() === address ||
            p.name?.trim().toUpperCase() === address ||
            p.prefix === address ||
            p.prefix === project.prefix),
      )
    )
      return "ambiguous";
    return project;
  }

  async function resolve(projectId: string, write = false) {
    const project = await link(projectId);
    if (typeof project === "string") throw new Error();
    if (write && project.autoStartPresetId !== null) throw new Error();
    return project;
  }

  function member(project: Project, task: z.infer<typeof rawTask>) {
    if (
      task.projectId !== project.id ||
      !task.key.startsWith(project.prefix + "-")
    )
      throw new Error();
    return boardCreate.output.parse(task);
  }

  async function lookup(project: Project, key: string) {
    if (!key.startsWith(project.prefix + "-")) throw new Error();
    const data = detail.parse(await call("show", key));
    if (data.task.key !== key) throw new Error();
    member(project, data.task);
    return data;
  }

  type Host = PluginHandlerContext["paseo"];
  type Target = { workspaceId: string; projectId: string; directory: string };

  // Resolve on the host. A linked worktree has its own .git file.
  async function checkout(paseo: Host, q: Target) {
    const space = paseo.workspaces.ref(q.workspaceId);
    await space.refresh();
    const w = space.current();
    if (!w || w.id !== q.workspaceId || w.projectId !== q.projectId ||
        w.background || w.archivingAt || space.directory !== q.directory ||
        !isAbsolute(q.directory)) throw Error();
    const path = await realpath(q.directory);
    let root = path;
    for (let dir = path; ; dir = dirname(dir)) {
      try {
        await lstat(join(dir, ".git"));
        root = dir;
        break;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
      if (dirname(dir) === dir) break;
    }
    const identity = await stat(root, { bigint: true });
    if (!identity.isDirectory()) throw Error();
    const owner = join(receiptDir, "writer-" + identity.dev + "-" + identity.ino);
    return { space, path, owner };
  }

  // Only this live run can recognize a released idle session. Retain all
  // such owners in the durable claim so restarts require closure again.
  type Handoff = {
    released: Map<string, { taskId: string; key: string; revision: string; proof: string }>;
    recheck: () => Promise<void>;
    started: (revision: string) => void;
  };
  async function reservation(
    paseo: Host, owner: string, q: Target, handoff?: Handoff,
  ): Promise<CheckoutStatus> {
    let raw: string;
    try {
      raw = await readFile(owner, "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return { state: "available" };
      throw e;
    }
    const prior = z.object({
      threadId: z.string().uuid(),
      workspaceId: z.string().min(1),
      projectId: z.string().min(1),
      taskId: z.string().min(1),
      key: checkoutStatus.output.shape.owner.unwrap().shape.key,
      role: startAssignment.input.shape.role,
      predecessors: z.array(z.string().uuid()).max(49).optional(),
    }).parse(JSON.parse(raw));
    const reserved = (reason: "delivery" | "background" | "session"): CheckoutStatus => {
      if (prior.projectId !== q.projectId || prior.workspaceId !== q.workspaceId)
        return { state: "reserved" };
      return {
        state: "reserved",
        owner: {
          key: prior.key, role: prior.role,
          session: prior.threadId.slice(0, 8), reason,
        },
      };
    };
    if (await pending(prior.taskId)) return reserved("delivery");
    const agent = paseo.agents.ref(prior.threadId);
    await agent.refresh();
    const a = agent.current();
    if (!a || a.id !== prior.threadId || a.workspaceId !== prior.workspaceId)
      return { state: "unknown" };
    for (const id of prior.predecessors ?? []) {
      if (handoff?.released.has(id) && prior.projectId === q.projectId && prior.workspaceId === q.workspaceId) continue;
      const handle = paseo.agents.ref(id);
      await handle.refresh();
      const previous = handle.current();
      if (previous?.id !== id || previous.workspaceId !== prior.workspaceId ||
          previous.status !== "closed" || previous.backgroundWork?.count !== 0) return reserved("session");
    }
    if (a.status !== "closed") {
      const release = handoff?.released.get(prior.threadId);
      if (a.status !== "idle" || prior.projectId !== q.projectId || prior.workspaceId !== q.workspaceId ||
          release?.taskId !== prior.taskId || release.key !== prior.key || a.labels?.role !== prior.role)
        return reserved("session");
    }
    if (a.backgroundWork?.count !== 0) return reserved("background");
    return { state: "available" };
  }

  server.handle(checkoutStatus, async (input, { paseo }): Promise<CheckoutStatus> => {
    try {
      const q = checkoutStatus.input.parse(input);
      const { owner } = await checkout(paseo, q);
      if (existsSync(owner + ".lock")) return { state: "locked" };
      return await reservation(paseo, owner, q);
    } catch {
      return { state: "unknown" };
    }
  });

  // Read only the committed revision and task-linked identities. A provider
  // role label alone is insufficient proof of a read-only review context.
  async function readReview(q: z.infer<typeof reviewContext.input>, paseo: Host) {
    const project = await resolve(q.projectId);
    const data = await lookup(project, q.key);
    if (data.task.updatedAt !== q.updatedAt || data.task.idea ||
        await pending(data.task.id) || await transferBlocked(data) || !data.taskThreads || data.taskThreads.length > 50)
      throw Error();
    const target = await checkout(paseo, q);
    const { stdout } = await execute("git", ["rev-parse", "--verify", "HEAD^{commit}"], {
      cwd: target.path, timeout: 5000, maxBuffer: 1024,
      env: { PATH: process.env.PATH || "/usr/bin:/bin", GIT_OPTIONAL_LOCKS: "0" },
    });
    const sessions = [];
    const seen = new Set<string>();
    for (const link of data.taskThreads) {
      if (link.taskId !== data.task.id || !link.workspaceId ||
          !z.string().uuid().safeParse(link.threadId).success || seen.has(link.threadId)) continue;
      seen.add(link.threadId);
      const workspace = paseo.workspaces.ref(link.workspaceId);
      const agent = paseo.agents.ref(link.threadId);
      await Promise.all([workspace.refresh(), agent.refresh()]);
      const w = workspace.current(), a = agent.current();
      if (!w || w.id !== link.workspaceId || w.projectId !== q.projectId ||
          w.background || w.archivingAt || !a || a.id !== link.threadId ||
          a.workspaceId !== w.id || a.background || a.archivedAt ||
          (a.labels?.task && a.labels.task !== q.key)) continue;
      const model = a.model && /^[a-z0-9][a-z0-9._-]{0,95}$/i.test(a.model) &&
        !/(secret|token|key|password|credential|[a-z0-9]{24})/i.test(a.model)
        ? a.model : "Unknown";
      sessions.push({
        id: a.id, model,
        reviewer: a.labels?.role === "reviewer",
        readOnly: a.currentModeId === "read-only" || a.currentModeId === "readonly",
      });
    }
    const context = reviewContext.output.parse({ revision: stdout.trim(), sessions });
    return { data, context };
  }
  server.handle(reviewContext, (input, { paseo }) =>
    guarded(async () => (await readReview(reviewContext.input.parse(input), paseo)).context),
  );

  // Only a digest and an expiry survive between preview and confirmation.
  const decisions = new Map<string, { hash: string; expires: number }>();
  server.handle(releaseDecision, (input, { paseo }) => guarded(async () => {
    const q = releaseDecision.input.parse(input);
    return exclusive(q.key, async () => {
      const submission = q.approval?.submission ?? randomUUID();
      const prior = decisions.get(submission);
      decisions.delete(submission);
      if (q.approval && (!prior || prior.expires <= Date.now())) throw Error();
      const project = await resolve(q.projectId, true);
      const { data, context } = await readReview(q, paseo);
      const { task } = data;
      if (project.id !== task.projectId) throw Error();
      const checked = assess(task, context, q.draft);
      if (!checked.body || checked.body !== q.reviewed) throw Error();
      const body = checked.body + "\nRelease decision · Operator approved the listed scope" +
        "\nSubmission · " + submission;
      if (body.length > 2000) throw Error();
      const hash = digest(JSON.stringify([task.id, q.projectId, q.workspaceId, q.directory, body]));
      const path = file(task.id) + ".decision";
      await mkdir(receiptDir, { recursive: true, mode: 0o700 });
      const guard = path + ".lock";
      await mkdir(guard, { mode: 0o700 });
      try {
        const fresh = await lookup(project, task.key);
        if (fresh.task.id !== task.id || fresh.task.updatedAt !== q.updatedAt ||
            fresh.task.idea || membership(fresh) !== membership(data) || await pending(task.id) ||
            await transferBlocked(fresh)) throw Error();
        try {
          const previous = await readFile(path, "utf8");
          const match = fresh.comments.find(c => c.taskId === task.id && digest(c.body.trim()) === previous);
          if (!match) return { state: "held" as const };
          if (match.body.split("\nSubmission · ")[0] === body.split("\nSubmission · ")[0])
            return { state: "recorded" as const };
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        }
        if (!q.approval) {
          for (const [id, entry] of decisions)
            if (entry.expires <= Date.now() || decisions.size >= 100) decisions.delete(id);
          decisions.set(submission, { hash, expires: Date.now() + 300000 });
          return { state: "preview" as const, submission, body };
        }
        if (prior?.hash !== hash || prior.expires <= Date.now()) throw Error();
        if ((await resolve(q.projectId, true)).id !== task.projectId) throw Error();
        const fd = await open(path, "w", 0o600);
        try {
          await fd.writeFile(digest(body));
          await fd.sync();
        } finally { await fd.close(); }
        const result = receipt.parse(await call("comment", task.key, "--body=" + body));
        if (result.comment.taskId !== task.id) throw Error();
        return { state: "recorded" as const };
      } finally { await rmdir(guard); }
    });
  }));

  async function verifiedAgent(
    paseo: PluginHandlerContext["paseo"],
    projectId: string,
    workspaceId: string,
    threadId: string,
    allowClosed = false,
  ) {
    const agent = paseo.agents.ref(threadId);
    const workspace = paseo.workspaces.ref(workspaceId);
    await Promise.all([agent.refresh(), workspace.refresh()]);
    const a = agent.current(),
      w = workspace.current();
    if (
      !a ||
      !w ||
      a.id !== threadId ||
      w.id !== workspaceId ||
      a.workspaceId !== w.id ||
      w.projectId !== projectId ||
      a.archivedAt ||
      a.background ||
      (!allowClosed && a.status === "closed") ||
      w.background || w.archivingAt
    )
      throw Error();
    return a;
  }
  server.handle(sessionMetrics, (input, { paseo }) =>
    guarded(async () => {
      const { projectId, threadId, workspaceId } =
        sessionMetrics.input.parse(input);
      const a = await verifiedAgent(paseo, projectId, workspaceId, threadId);
      return sessionMetrics.output.parse(a.lastUsage ?? {});
    }),
  );
  // Provider identifiers and window labels can include private account names.
  const publicNames = new Map([
    ["codex", "Codex"], ["codex-original", "Codex"], ["codex-tractor", "Codex"],
    ["codex-second", "Codex"], ["claude", "Claude"], ["gemini", "Gemini"],
    ["grok", "Grok"], ["copilot", "Copilot"], ["opencode", "OpenCode"],
    ["kimi", "Kimi"], ["deepseek", "DeepSeek"],
  ]);
  // Exact IDs from the local usage plugin. Never borrow another Codex account's quota.
  const usageSources = new Map([
    ["codex-second", "second-codex-usage"],
    ["codex-original", "codex-primary-reset-credits"],
    ["codex-tractor", "codex-tractor-usage"],
  ]);
  async function usage(paseo: Host) {
    const result = await paseo.providers.listUsage();
    // Paseo 0.22 can report only the oldest timestamp across the snapshot.
    // A source-specific timestamp always takes precedence, including stale data.
    return result.providers.map(p => ({
      ...p, fetchedAt: p.fetchedAt ?? result.fetchedAt,
    }));
  }
  async function reports(paseo: Host) {
    const providers = await usage(paseo);
    const result = [];
    const now = Date.now();
    for (const p of providers) {
      if (p.status !== "available" || !p.fetchedAt ||
          providers.filter(v => v.providerId === p.providerId).length !== 1) continue;
      const age = now - Date.parse(p.fetchedAt);
      if (!(age >= 0 && age < 300000)) continue;
      const window = p.windows.filter(w =>
        typeof w.remainingPct === "number" && w.remainingPct >= 0 && w.remainingPct <= 100 &&
        (w.resetsAt == null || Date.parse(w.resetsAt) > now)
      ).sort((a, b) => a.remainingPct! - b.remainingPct!)[0];
      if (!window) continue;
      const seconds = window.durationSeconds;
      result.push({
        provider: publicNames.get(p.providerId) ?? ([...usageSources.values()].includes(p.providerId) ? "Codex" : "Other provider"),
        remaining: window.remainingPct,
        interval: seconds && Number.isSafeInteger(seconds) && seconds > 0 ? seconds : null,
        reset: window.resetsAt ? new Date(window.resetsAt).toISOString() : null,
        at: new Date(p.fetchedAt).toISOString(),
      });
    }
    return capacity.output.parse(result);
  }
  server.handle(capacity, (input, { paseo }) =>
    guarded(async () => {
      await resolve(capacity.input.parse(input).projectId);
      return reports(paseo);
    }),
  );
  server.handle(quotaAlerts, (input, { paseo }) =>
    guarded(async () => {
      const ids = new Set(quotaAlerts.input.parse(input).projects);
      const boards = directory.parse(await call("project", "list")).projects;
      if (!boards.some(b => b.linkedBbProjectId && ids.has(b.linkedBbProjectId))) return [];
      return (await reports(paseo)).filter(r => r.remaining === 0);
    }),
  );
  // A receipt precedes the irreversible call. Keep it across disconnects until Tasks confirms attachment.
  async function start(input: unknown, paseo: Host, gate?: (owner: string, taskId: string) => Promise<() => boolean>, handoff?: Handoff) {
      const q = startAssignment.input.parse(input);
      if (q.provider === "grok") throw Error("Use native Paseo for Grok.");
      return exclusive(q.task.key, async () => {
        const project = await resolve(q.projectId, true);
        const target = await checkout(paseo, q);
        const { owner } = target;
        const data = await lookup(project, q.task.key);
        const t = data.task;
        if (
          t.idea ||
          !data.taskThreads ||
          data.taskThreads.length ||
          t.updatedAt !== q.task.updatedAt ||
          t.title !== q.task.title ||
          t.description !== q.task.description ||
          t.status !== q.task.status
        )
          throw Error();
        const spec = assignment(t, q.provider, q.model, q.role, q.plan, !!handoff);
        if (unsafeNote(spec.prompt) || spec.prompt !== q.preview) throw Error();
        const threadId = randomUUID();
        await mkdir(receiptDir, { recursive: true, mode: 0o700 });
        // Serialize check and replacement even across plugin instances.
        // Leave the durable owner in place after attachment or a lost reply.
        const guard = owner + ".lock";
        await mkdir(guard, { mode: 0o700 });
        let space;
        let authorized: (() => boolean) | undefined;
        try {
          if ((await reservation(paseo, owner, q, handoff)).state !== "available") throw Error();
          const board = await resolve(q.projectId, true);
          if (board.id !== project.id) throw Error();
          for (const prerequisite of q.plan?.prerequisites ?? []) {
            const dependency = await lookup(board, prerequisite.key);
            const { task } = dependency;
            const released = handoff && [...handoff.released.values()].some(r =>
              r.key === task.key && r.taskId === task.id && r.revision === task.updatedAt && task.status === "in_progress");
            if (task.idea || (!released && task.status !== "done") || task.updatedAt !== prerequisite.updatedAt ||
                await pending(task.id) || await transferBlocked(dependency)) throw Error();
          }
          const latest = await lookup(board, t.key);
          if (latest.task.id !== t.id || latest.task.updatedAt !== t.updatedAt ||
              latest.task.status !== t.status || latest.task.idea ||
              latest.taskThreads?.length !== 0 || await transferBlocked(latest) ||
              assignment(latest.task, q.provider, q.model, q.role, q.plan, !!handoff).prompt !== q.preview)
            throw Error();
          const fresh = await checkout(paseo, q);
          if (fresh.owner !== owner || fresh.path !== target.path) throw Error();
          space = fresh.space;
          authorized = await gate?.(owner, t.id);
          await handoff?.recheck();
          if (authorized) {
            const current = await resolve(q.projectId, true);
            if (current.id !== board.id) throw Error();
            const check = await lookup(current, t.key);
            if (check.task.id !== t.id || check.task.idea || check.task.status !== "todo" ||
                check.task.updatedAt !== t.updatedAt || check.task.stage !== q.task.stage ||
                check.task.title !== t.title || check.task.description !== t.description ||
                check.taskThreads?.length !== 0 || await transferBlocked(check) ||
                (await checkout(paseo,q)).owner !== owner || !authorized()) throw Error();
          }
          const fd = await open(file(t.id), "wx", 0o600);
          try {
            await fd.writeFile(threadId);
            await fd.sync();
          } finally {
            await fd.close();
          }
          const temporary = join(guard, "claim");
          const claim = await open(temporary, "wx", 0o600);
          try {
            await claim.writeFile(JSON.stringify({
              threadId, workspaceId: q.workspaceId, projectId: q.projectId,
              predecessors: handoff ? [...handoff.released.keys()] : undefined,
              taskId: t.id, key: t.key, revision: t.updatedAt, role: q.role,
            }));
            await claim.sync();
          } finally {
            await claim.close();
          }
          // Publish a complete claim in one operation. An interrupted write
          // leaves a nonempty guard and blocks reuse until operator review.
          await rename(temporary, owner);
        } finally {
          await rmdir(guard);
        }
        let linked = false;
        try {
          if (authorized && !authorized()) throw Error();
          const created = await space.agents.create({
            ...spec,
            agentId: threadId,
          });
          if (created.id !== threadId) throw Error();
          const actual = await verifiedAgent(
            paseo,
            q.projectId,
            q.workspaceId,
            threadId,
          );
          if (actual.labels?.task !== t.key) throw Error();
          const current = await resolve(q.projectId, true);
          if (current.id !== project.id) throw Error();
          const before = await lookup(current, t.key);
          if (
            before.task.id !== t.id ||
            !before.taskThreads ||
            before.taskThreads.some((r) => r.threadId !== threadId)
          )
            throw Error();
          if (!before.taskThreads.length)
            await call("attach", t.key, "--thread", threadId);
          const confirmed = await lookup(current, t.key);
          if (
            confirmed.task.id !== t.id ||
            !confirmed.taskThreads?.some(
              (r) =>
                r.taskId === t.id &&
                r.workspaceId === q.workspaceId &&
                r.threadId === threadId,
            )
          )
            throw Error();
          linked = true;
          await unlink(file(t.id));
          let revision = confirmed.task.updatedAt;
          if (confirmed.task.status === t.status && !confirmed.task.idea) {
            const updated = result.parse(
              await call("update", t.key, "--status=in_progress"),
            ).task;
            revision = updated.updatedAt;
            if (updated.id !== t.id || updated.status !== "in_progress")
              throw Error();
          } else if (confirmed.task.status !== "in_progress") throw Error();
          handoff?.started(revision);
          return { threadId, state: "linked" as const };
        } catch {
          return {
            threadId,
            state: linked
              ? ("status_pending" as const)
              : ("unconfirmed" as const),
          };
        }
      });
  }
  server.handle(startAssignment, (input, { paseo }) => guarded(() => start(input, paseo)));
  server.handle(attachThread, (input, { paseo }) =>
    guarded(async () => {
      const { projectId, threadId, workspaceId, key, updatedAt, verifyOnly } =
        attachThread.input.parse(input);
      return exclusive(key, async () => {
        const project = await resolve(projectId, true);
        const agent = await verifiedAgent(
          paseo,
          projectId,
          workspaceId,
          threadId,
        );
        if (agent.labels?.task && agent.labels.task !== key) throw Error();
        const data = await lookup(project, key);
        if (
          data.task.idea ||
          data.task.updatedAt !== updatedAt ||
          !data.taskThreads ||
          ["done", "canceled"].includes(data.task.status)
        )
          throw Error();
        const present = (d: typeof data) =>
          d.taskThreads?.some(
            (r) =>
              r.taskId === data.task.id &&
              r.threadId === threadId &&
              r.workspaceId === workspaceId,
          );
        const held = await pending(data.task.id);
        if (verifyOnly && (!held || !present(data))) throw Error();
        if (held && (held !== threadId || agent.labels?.task !== key ||
            data.taskThreads.some(link => link.taskId !== data.task.id ||
              link.threadId !== held || link.workspaceId !== workspaceId))) throw Error();
        if (!present(data)) {
          const context = z
            .object({
              sessionTasks: z.array(
                z.object({
                  key: z.string(),
                  status: z.string(),
                  idea: z.boolean().optional(),
                }),
              ),
            })
            .parse(await run(["context", "--json"], threadId));
          if (
            context.sessionTasks.some(
              (t) =>
                !t.idea &&
                t.key !== key &&
                !["done", "canceled"].includes(t.status),
            )
          )
            throw Error();
          await call("attach", key, "--thread", threadId);
          if (!present(await lookup(project, key))) throw Error();
        }
        if (held) await unlink(file(data.task.id));
        return { ok: true as const };
      });
    }),
  );
  server.handle(deskLinks, (input) =>
    guarded(async () => {
      const { projectId, threadId, workspaceId } = deskLinks.input.parse(input);
      const project = await resolve(projectId);
      const context = z
        .object({ sessionTasks: z.array(rawTask) })
        .parse(await run(["context", "--json"], threadId));
      const keys = context.sessionTasks
        .filter(
          (t) =>
            t.projectId === project.id &&
            t.key.startsWith(project.prefix + "-"),
        )
        .sort(
          (a, b) =>
            Number(b.status === "in_progress") -
              Number(a.status === "in_progress") ||
            b.updatedAt.localeCompare(a.updatedAt),
        )
        .slice(0, 8);
      const links = [];
      for (const t of keys) {
        const d = await lookup(project, t.key);
        if (
          d.task.id === t.id &&
          d.taskThreads?.some(
            (r) =>
              r.taskId === t.id &&
              r.workspaceId === workspaceId &&
              r.threadId === threadId,
          )
        ) {
          links.push({ ...d.task, idea: !!d.task.idea });
        }
      }
      return deskLinks.output.parse(links);
    }),
  );
  server.handle(boardList, (input) =>
    guarded(async () => {
      const { projectId } = boardList.input.parse(input);
      const project = await link(projectId);
      if (typeof project === "string") {
        return boardList.output.parse({
          access: project,
          prefix: "",
          tasks: [],
          stages: [],
          hasMore: false,
        });
      }
      const access = project.autoStartPresetId === null ? "write" : "readonly";
      const { prefix, stages } = project;
      const { tasks, nextCursor } = page.parse(
        await call("list", "--project", project.id, "--limit", "100"),
      );
      return boardList.output.parse({
        access,
        prefix,
        stages,
        tasks: tasks.map((t) => {
          const parent = tasks.find((p) => p.id === t.parentTaskId);
          const item = member(project, t);
          return parent
            ? { ...item, parentKey: member(project, parent).key }
            : item;
        }),
        hasMore: nextCursor !== null,
      });
    }),
  );
  server.handle(boardCreate, (input) =>
    guarded(async () => {
      const { projectId, title, description } = boardCreate.input.parse(input);
      if (unsafeNote(title) || unsafeNote(description ?? "")) throw Error();
      const project = await resolve(projectId, true);
      const args = ["create", "--project", project.id, "--title=" + title];
      if (description) args.push("--description=" + description);
      return member(project, result.parse(await call(...args)).task);
    }),
  );
  // The host-wide inbox needs no task description, links or comment history.
  server.handle(inboxNote, input =>
    guarded(async () => {
      const { projectId, key } = inboxNote.input.parse(input);
      const project = await resolve(projectId);
      const { task, comments } = await lookup(project, key);
      const latest = comments.filter(c => c.taskId === task.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
      const note = latest?.body.trim() ?? "";
      const plain = /^[\p{L}\p{M}\p{N} ,’'()!?–—-]{1,119}\.?$/u.test(note) &&
        !/(?:password|passwd|secret|bearer|token|key|cookie|authorization|credential|prompt|transcript|private|[a-z0-9-]{20}|\d{8})/i.test(note);
      return { key, note: plain ? note : null };
    }),
  );
  server.handle(boardShow, (input) =>
    guarded(async () => {
      const { projectId, key, requireWrite } = boardShow.input.parse(input);
      const project = await resolve(projectId, requireWrite);
      const { task, comments, taskThreads } = await lookup(project, key);
      const recent = comments
        .filter((c) => c.taskId === task.id && c.body.trim())
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, 10)
        .map((c) => ({
          body: c.body.trim().slice(0, 2000),
          createdAt: c.createdAt,
        }));
      return boardShow.output.parse({
        pending: await pending(task.id),
        task,
        comments: recent,
        idea: task.idea,
        threads: taskThreads
          ?.filter((r) => r.taskId === task.id)
          .map((r) => r.threadId),
      });
    }),
  );
  server.handle(boardUpdate, (input) =>
    guarded(async () => {
      const { projectId, key, updatedAt, status, stage } = boardUpdate.input.parse(input);
      return exclusive(key, async () => {
        const project = await resolve(projectId, true);
        if (stage && (!project.stages.includes(stage) || stage.toLowerCase() === "none"))
          throw Error();
        const { task } = await lookup(project, key);
        if (task.idea || task.updatedAt !== updatedAt) throw Error();
        const args = ["update", key];
        if (status) args.push("--status=" + status);
        if (stage !== undefined) args.push("--stage=" + (stage ?? "none"));
        const updated = result.parse(await call(...args)).task;
        if (updated.id !== task.id || updated.key !== key || updated.idea ||
            (status && updated.status !== status) ||
            (stage !== undefined && updated.stage !== stage)) throw Error();
        return member(project, updated);
      });
    }),
  );
  const transferPath = (id: string) => file(id) + ".transfer";
  const digest = (body: string) => createHash("sha256").update(body).digest("hex");
  function membership(data: z.infer<typeof detail>) {
    return JSON.stringify(data.taskThreads?.map(t =>
      JSON.stringify([t.taskId, t.threadId, t.workspaceId])).sort());
  }
  async function checkWriters(
    paseo: Host, project: Project, data: z.infer<typeof detail>, scope: Target,
  ): Promise<z.infer<typeof writerStatus.output>["state"]> {
    const { task, taskThreads } = data;
    if (task.idea || ["done", "canceled"].includes(task.status)) return "unknown";
    if (await pending(task.id)) return "pending";
    if (!taskThreads?.length || taskThreads.length > 50) return "unknown";
    const { owner } = await checkout(paseo, scope);
    if (existsSync(owner + ".lock") ||
        (await reservation(paseo, owner, scope)).state !== "available") return "open";
    const threads = taskThreads.map(link => {
      if (link.taskId !== task.id || !link.workspaceId ||
          !z.string().uuid().safeParse(link.threadId).success) throw Error();
      const space = paseo.workspaces.ref(link.workspaceId);
      const thread = paseo.agents.ref(link.threadId);
      return { link, space, thread };
    });
    await Promise.all(threads.flatMap(({ space, thread }) => [space.refresh(), thread.refresh()]));
    const fresh = await lookup(await resolve(scope.projectId, true), task.key);
    if (fresh.task.id !== task.id || fresh.task.updatedAt !== task.updatedAt ||
        fresh.task.idea || fresh.task.status !== task.status ||
        membership(data) !== membership(fresh) || await pending(task.id)) return "unknown";
    for (const { link, space, thread } of threads) {
      const w = space.current(), a = thread.current();
      if (!w || w.id !== link.workspaceId || w.projectId !== project.linkedBbProjectId ||
          w.background || w.archivingAt || !a || a.id !== link.threadId ||
          a.workspaceId !== w.id || a.background ||
          (a.labels?.task && a.labels.task !== task.key)) return "unknown";
      if (a.status !== "closed" || a.backgroundWork?.count !== 0) return "open";
    }
    return "stopped";
  }
  // An unresolved post survives client reload and plugin restart. A matching
  // comment must include the unique submission ID in the reviewed body.
  async function transferBlocked(data: z.infer<typeof detail>) {
    return existsSync(transferPath(data.task.id) + ".lock") || await heldTransfer(data);
  }
  async function heldTransfer(data: z.infer<typeof detail>) {
    try {
      const hash = await readFile(transferPath(data.task.id), "utf8");
      return !data.comments.some(c => c.taskId === data.task.id && digest(c.body.trim()) === hash);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw e;
    }
  }
  const reviews = new Map<string, { key: string; scope: string; revision: string; links: string; bodyDigest: string; at: number }>();
  server.handle(writerStatus, async (input, { paseo }): Promise<z.infer<typeof writerStatus.output>> => {
    try {
      const q = writerStatus.input.parse(input);
      const project = await resolve(q.projectId, true);
      const data = await lookup(project, q.key);
      if (data.task.updatedAt !== q.updatedAt) return { state: "unknown" };
      if (await transferBlocked(data)) return { state: "pending" };
      const state = await checkWriters(paseo, project, data, q);
      if (state !== "stopped") return { state };
      const submission = randomUUID();
      for (const [id, r] of reviews)
        if (Date.now() - r.at >= 300000 || reviews.size >= 100) reviews.delete(id);
      reviews.set(submission, {
        bodyDigest: digest(q.body + "\nSubmission · " + submission),
        key: data.task.id, revision: q.updatedAt, links: membership(data),
        scope: JSON.stringify([q.projectId, q.workspaceId, q.directory]), at: Date.now(),
      });
      return { state, submission };
    } catch {
      return { state: "unknown" };
    }
  });
  server.handle(boardComment, (input, context) =>
    guarded(async () => {
      const { projectId, key, updatedAt, body, approvedOwner, approval } = boardComment.input.parse(input);
      if (unsafeNote(body) || body.includes("Release decision · ")) throw Error();
      return exclusive(key, async () => {
        const project = await resolve(projectId, true);
        const data = await lookup(project, key);
        const { task, comments } = data;
        if (task.idea || task.updatedAt !== updatedAt) throw Error();
        const marker = "Approved next owner · ";
        if (approvedOwner && approval) {
          const reviewed = reviews.get(approval.submission);
          reviews.delete(approval.submission);
          if (!reviewed || reviewed.bodyDigest !== digest(body) || reviewed.key !== task.id || reviewed.revision !== updatedAt ||
              reviewed.scope !== JSON.stringify([projectId, approval.workspaceId, approval.directory]) ||
              reviewed.links !== membership(data) || Date.now() - reviewed.at >= 300000 ||
              !body.startsWith(key + " · Handoff\n") || body.split(marker).length !== 2 ||
              !body.endsWith("\nTask revision · " + updatedAt + "\n" + marker + approvedOwner +
                "\nSubmission · " + approval.submission) ||
              !/^Next step: \S/m.test(body)) throw Error();
          await mkdir(receiptDir, { recursive: true, mode: 0o700 });
          const path = transferPath(task.id);
          const guard = path + ".lock";
          await mkdir(guard, { mode: 0o700 });
          try {
            if (await heldTransfer(data) ||
                await checkWriters(context.paseo, project, data, { ...approval, projectId }) !== "stopped")
              throw Error();
            const fd = await open(path, "w", 0o600);
            try {
              await fd.writeFile(digest(body));
              await fd.sync();
            } finally {
              await fd.close();
            }
            const result = receipt.parse(await call("comment", key, "--body=" + body));
            if (result.comment.taskId !== task.id) throw Error();
            await unlink(path);
            return { ok: true as const };
          } finally {
            await rmdir(guard);
          }
        } else if (approvedOwner || approval || body.includes(marker)) throw Error();
        if (comments.some(c => c.taskId === task.id && c.body.trim() === body.trim()))
          return { ok: true as const };
        const response = receipt.parse(await call("comment", key, "--body=" + body));
        if (response.comment.taskId !== task.id) throw Error();
        return { ok: true as const };
      });
    }),
  );

  // Approval is deliberately process-local. On restart only the durable
  // delivery and checkout guards survive, never authority to replay a plan.
  type Scope = NonNullable<z.infer<typeof managed.input>["scope"]>;
  type Run = {
    status: ManagedStatus; busy: boolean; timer?: ReturnType<typeof setTimeout>;
    advance: () => Promise<void>;
  };
  const runs = new Map<string, Run>();
  let disposed = false;
  server.handle(managed, (input, { paseo }) => guarded(async (): Promise<ManagedStatus> => {
    const q = managed.input.parse(input);
    const key = JSON.stringify([q.projectId,q.workspaceId,q.directory]);
    const old = runs.get(key);
    if (q.action === "status") return old?.status ?? {
      state: "idle", revision: 0, completed: 0, keys: [], message: "No active approval.",
    };
    if (disposed || q.runId !== old?.status.runId) throw Error();
    if (q.action !== "approve") {
      if (!old || ["complete","stopped"].includes(old.status.state)) throw Error();
      if (q.action === "resume") {
        if (old.busy || !["held","paused"].includes(old.status.state)) throw Error();
        old.status.state = "running";
        await old.advance();
      } else {
        clearTimeout(old.timer);
        old.status.state = q.action === "pause" ? "paused" : "stopped";
      }
      return old.status;
    }
    if (!q.scope || (old && (old.busy || !["complete","stopped"].includes(old.status.state)))) throw Error();
    const scope = q.scope;
    const { plan, tasks } = scope;
    const { ordered, errors } = reviewPlan(plan);
    if (errors.length || ordered.length !== tasks.length) throw Error();
    const board = await resolve(q.projectId,true);
    const { owner } = await checkout(paseo,q);
    const ids = new Map<string,string>();
    const completedThreads: string[] = [];
    const released: Handoff["released"] = new Map();
    let startedRevision: string | undefined;
    // Hash the final reply locally. Never forward a worker transcript or
    // accept a board comment, quoted prompt, tool result or earlier turn.
    async function proof(id: string, step: Scope["plan"]["steps"][number]) {
      const handle = paseo.agents.ref(id);
      const page = await handle.timeline.refetch({ direction: "tail", limit: 1, projection: "projected" });
      const entry = page.entries.at(-1);
      if (page.agentId !== id || page.hasNewer !== false || page.gap || page.staleCursor ||
          page.reset || !entry?.turnId || entry.item.type !== "assistant_message" ||
          entry.provider !== step.provider || entry.seqEnd !== page.window.maxSeq) return;
      const lines = entry.item.text.trimEnd().split(/\r?\n/);
      const evidence = lines.at(-2) ?? "";
      if (lines.at(-1) !== handoffSignal(step.boardKey, plan.revision, step.id) ||
          !/^Evidence: [^\s\[].{10,498}\S$/.test(evidence) || unsafeNote(evidence)) return;
      const queue = await handle.queue.list({ timeout: 5000 });
      const a = await verifiedAgent(paseo,q.projectId,q.workspaceId,id);
      if (queue.held !== false || !Array.isArray(queue.items) || queue.items.length ||
          a.status !== "idle" || a.activeTurn || a.nextTurnPending || a.lastError ||
          a.attentionReason === "error" || a.attentionReason === "permission" ||
          a.waitingOn || a.localWaitingOn || a.backgroundWork?.count !== 0 ||
          a.backgroundWork.runningCount || a.backgroundWork.heartbeatCount ||
          !Array.isArray(a.pendingPermissions) || a.pendingPermissions.length ||
          a.labels?.task !== step.boardKey || a.labels.role !== step.role ||
          a.provider !== step.provider || a.model !== step.model || a.cwd !== q.directory ||
          page.agent?.id !== id || page.agent.status !== "idle" ||
          a.updatedAt !== page.agent.updatedAt || !a.updatedAt || !a.lastUserMessageAt ||
          !(Date.parse(entry.timestamp) >= Date.parse(a.lastUserMessageAt))) return;
      return digest(JSON.stringify([page.epoch, entry.turnId, entry.seqEnd, a.updatedAt, entry.item.text]));
    }
    if (ordered.some(s => providerMode(s.provider) === "manual") ||
        (scope.workerHandoff && !ordered.some(s => providerMode(s.provider) === "handoff"))) throw Error();
    for (const step of ordered) {
      const approved = tasks.find(t => t.key === step.boardKey);
      if (!approved || approved.status !== "todo" || step.workspace !== q.workspaceId) throw Error();
      if (step.role === "reviewer") {
        const reviewer = publicNames.get(step.provider);
        if (!reviewer || !step.after.length) throw Error();
        for (const id of step.after) {
          const author = publicNames.get(plan.steps.find(s => s.id === id)!.provider);
          if (!author || author === reviewer) throw Error();
        }
      }
      const data = await lookup(board,approved.key);
      if (data.task.idea || data.taskThreads?.length !== 0 || await pending(data.task.id) ||
          await transferBlocked(data) || data.task.stage !== approved.stage ||
          data.task.updatedAt !== approved.updatedAt || data.task.status !== approved.status ||
          data.task.title !== approved.title || data.task.description !== approved.description ||
          unsafeNote(approved.title + "\n" + approved.description)) throw Error();
      ids.set(approved.key,data.task.id);
    }
    if (disposed || runs.get(key) !== old) throw Error();
    const status: ManagedStatus = { workerHandoff: scope.workerHandoff, runId: randomUUID(), revision: plan.revision,
      completed: 0, keys: ordered.map(s => s.boardKey), state: "running", message: "Checking scope" };
    const run: Run = { status, busy: false, advance };
    runs.set(key,run);
    async function advance() {
      if (disposed || run.busy || status.state !== "running") return;
      run.busy = true;
      let waitingForQuota = false;
      let reason = "Check board revisions, links and checkout before resuming.";
      try {
        const project = await resolve(q.projectId,true);
        if (project.id !== board.id || (await checkout(paseo,q)).owner !== owner) throw Error();
        for (let i = 0; i < ordered.length; i++) {
          const step = plan.steps.find(s => s.id === ordered[i].id)!;
          const task = tasks.find(t => t.key === step.boardKey)!;
          const data = await lookup(project,task.key);
          const t = data.task;
          if (t.id !== ids.get(t.key) || t.idea || t.title !== task.title ||
              t.description !== task.description || t.stage !== task.stage ||
              await pending(t.id) || await transferBlocked(data)) throw Error();
          if (i < status.completed) {
            const previous = completedThreads[i];
            const release = released.get(previous);
            const closedFallback = release && t.status === "done";
            if ((!closedFallback && (t.status !== task.status || t.updatedAt !== task.updatedAt)) ||
                data.taskThreads?.length !== 1 || data.taskThreads[0].taskId !== t.id ||
                data.taskThreads[0].workspaceId !== q.workspaceId ||
                data.taskThreads[0].threadId !== previous) throw Error();
            if (release && !closedFallback) {
              if (await proof(previous,step) !== release.proof) throw Error();
              continue;
            }
            const writer = await verifiedAgent(paseo, q.projectId, q.workspaceId, previous, true);
            if (writer.status !== "closed" || writer.backgroundWork?.count !== 0 ||
                writer.labels?.task !== t.key || writer.labels.role !== step.role) throw Error();
            if (closedFallback) {
              released.delete(previous);
              task.status = "done";
              task.updatedAt = t.updatedAt;
            }
            continue;
          }
          if (status.threadId) {
            if (data.taskThreads?.length !== 1 || data.taskThreads[0].taskId !== t.id ||
                data.taskThreads[0].threadId !== status.threadId ||
                data.taskThreads[0].workspaceId !== q.workspaceId ||
                !["in_progress","in_review","done"].includes(t.status)) throw Error();
            const agent = await verifiedAgent(paseo,q.projectId,q.workspaceId,status.threadId,true);
            if (agent.labels?.task !== t.key || agent.labels.role !== step.role) throw Error();
            if (disposed || status.state !== "running") return;
            if ((agent.status === "idle" || agent.status === "closed") &&
                agent.backgroundWork?.count == null) {
              reason = t.key + " · Paseo cannot verify background work. Checkout reserved. Check the original session before resuming.";
              throw Error();
            }
            if (t.status !== "done" || agent.status !== "closed" || agent.backgroundWork?.count !== 0) {
              const canSignal = scope.workerHandoff && providerMode(step.provider) === "handoff";
              status.message = t.key + (canSignal
                ? " · waiting for verified worker handoff or Done and closure"
                : " · waiting for Done and a closed session");
              if (!canSignal || t.status !== "in_progress" || agent.status !== "idle") return;
              if (t.updatedAt !== startedRevision) throw Error();
              const signal = await proof(status.threadId, step);
              if (!signal || disposed || status.state !== "running") return;
              released.set(status.threadId, { taskId: t.id, key: t.key, revision: t.updatedAt, proof: signal });
            }
            task.status = t.status;
            task.updatedAt = t.updatedAt;
            completedThreads.push(status.threadId);
            status.completed++;
            delete status.threadId;
            continue;
          }
          if (t.status !== "todo" || t.updatedAt !== task.updatedAt || data.taskThreads?.length !== 0) throw Error();
          if (disposed || status.state !== "running") return;
          const { brief } = planForTask(plan,t.key,tasks.map(item =>
            completedThreads.some(id => released.get(id)?.key === item.key)
              ? { ...item, status: "done" } : item));
          if (!brief) throw Error();
          const { provider, model, role } = step;
          const preview = assignment(task,provider,model,role,brief,scope.workerHandoff).prompt;
          status.message = "Checking " + t.key;
          const result = await start({ projectId:q.projectId, workspaceId:q.workspaceId,
            directory:q.directory, task, provider, model, role, plan:brief, preview },paseo,
            async (actual,id) => {
              if (actual !== owner || id !== t.id) throw Error();
              reason = "Quota unavailable, stale or at reserve for " + t.key;
              const source = usageSources.get(provider);
              const matches = (await usage(paseo)).filter(p =>
                p.providerId === provider || p.providerId === source);
              const p = matches[0];
              const now = Date.now();
              const age = now - Date.parse(p?.fetchedAt ?? "");
              if (matches.length !== 1 || p.status !== "available" || !(age >= 0 && age < 300000) ||
                  !p.windows.length || !p.windows.every(w => typeof w.remainingPct === "number" &&
                    w.remainingPct >= 0 && w.remainingPct <= 100 &&
                    (w.resetsAt == null || Date.parse(w.resetsAt) > now))) throw Error();
              if (disposed || status.state !== "running") throw Error();
              if (p.windows.some(w => w.remainingPct! <= 10)) {
                waitingForQuota = true;
                reason = t.key + " · quota at reserve. Checking again in one minute.";
                throw Error();
              }
              const expires = Math.min(now + 300000 - age,
                ...p.windows.map(w => w.resetsAt ? Date.parse(w.resetsAt) : Infinity));
              reason = "Check task revision, quota and delivery receipts for " + t.key;
              return () => !disposed && status.state === "running" && Date.now() < expires;
            }, scope.workerHandoff ? {
              released, started: revision => { startedRevision = revision; },
              async recheck() {
                reason = "Check worker handoff, ownership and board revisions.";
                for (const [id, release] of released) {
                  const prior = plan.steps.find(s => s.boardKey === release.key)!;
                  const current = await lookup(project, release.key);
                  const link = current.taskThreads?.[0];
                  if (current.task.id !== release.taskId || current.task.idea ||
                      current.task.updatedAt !== release.revision || current.task.status !== "in_progress" ||
                      current.taskThreads?.length !== 1 || link?.threadId !== id ||
                      link.taskId !== release.taskId || link.workspaceId !== q.workspaceId ||
                      await pending(release.taskId) || await transferBlocked(current) ||
                      await proof(id,prior) !== release.proof) throw Error();
                }
                if (disposed || status.state !== "running") throw Error();
                reason = "Check delivery and checkout receipts for " + t.key;
              },
            } : undefined);
          status.threadId = result.threadId;
          if (result.state !== "linked") throw Error();
          status.message = t.key + " · dispatched";
          return;
        }
        if (status.state === "running") status.state = "complete";
        status.message = released.size ? "Plan finished. Review open tasks and sessions." : "All linked tasks completed";
      } catch {
        if (status.state === "running") {
          if (!waitingForQuota) status.state = "held";
          status.message = reason;
        }
      } finally {
        run.busy = false;
        if (!disposed && status.state === "running") {
          run.timer = setTimeout(() => void advance(), waitingForQuota ? 60000 : 15000);
          run.timer.unref();
        }
      }
    }
    await advance();
    return status;
  }));
  return () => {
    disposed = true;
    for (const run of runs.values()) clearTimeout(run.timer);
    runs.clear();
  };
}
