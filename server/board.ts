import { execFile, spawn } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { open, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve as absolute } from "node:path";
import { promisify } from "node:util";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { z } from "zod";
import {
  boardPrefix,
  boardStages,
  boardList,
  boardCreate,
  boardUpdate,
  boardShow,
  boardComment,
} from "../shared/board";

const defaultExecutable = join(
  homedir(),
  ".paseo/plugin-data/tasks/bin/paseo-tasks",
);
const execute = promisify(execFile);
async function cli(args: string[]): Promise<unknown> {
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
      PATH:
        "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:" +
        (process.env.PATH || ""),
      ...(bridge ? { PASEO_TASKS_BRIDGE_FILE: absolute(bridge) } : {}),
    },
  };
  // Tasks exits before long pipes drain. A regular descriptor makes stdout
  // synchronous on POSIX. Unlink it before the CLI receives any task data.
  if (args[0] === "list" || args[0] === "show") {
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

export function registerBoard(server: PluginServerContext, run = cli) {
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
        tasks: tasks.map((t) => member(project, t)),
        hasMore: nextCursor !== null,
      });
    }),
  );
  server.handle(boardCreate, (input) =>
    guarded(async () => {
      const { projectId, title, description } = boardCreate.input.parse(input);
      const project = await resolve(projectId, true);
      const args = ["create", "--project", project.id, "--title=" + title];
      if (description) args.push("--description=" + description);
      return member(project, result.parse(await call(...args)).task);
    }),
  );
  server.handle(boardShow, (input) =>
    guarded(async () => {
      const { projectId, key, requireWrite } = boardShow.input.parse(input);
      const project = await resolve(projectId, requireWrite);
      const { task, comments } = await lookup(project, key);
      const recent = comments
        .filter((c) => c.taskId === task.id && c.body.trim())
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, 10)
        .map((c) => ({
          body: c.body.trim().slice(0, 2000),
          createdAt: c.createdAt,
        }));
      return boardShow.output.parse({ task, comments: recent });
    }),
  );
  server.handle(boardUpdate, (input) =>
    guarded(async () => {
      const { projectId, key, status, stage } = boardUpdate.input.parse(input);
      const project = await resolve(projectId, true);
      const { stages } = project;
      if (stage && (!stages.includes(stage) || stage.toLowerCase() === "none"))
        throw new Error();
      const { task } = await lookup(project, key);
      const args = ["update", key];
      if (status) args.push("--status=" + status);
      if (stage !== undefined) args.push("--stage=" + (stage ?? "none"));
      const updated = result.parse(await call(...args)).task;
      if (updated.id !== task.id || updated.key !== key) throw new Error();
      return member(project, updated);
    }),
  );
  server.handle(boardComment, (input) =>
    guarded(async () => {
      const { projectId, key, body } = boardComment.input.parse(input);
      const project = await resolve(projectId, true);
      const { task } = await lookup(project, key);
      const response = receipt.parse(
        await call("comment", key, "--body=" + body),
      );
      if (response.comment.taskId !== task.id) throw new Error();
      return { ok: true as const };
    }),
  );
}
