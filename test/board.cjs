const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { compileFunction } = require("node:vm");
const ts = require("typescript");

function load(path, deps = {}, env = {}) {
  const filename = require.resolve(path);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const exports = {};
  compileFunction(outputText, ["exports", "require", "process"], { filename })(
    exports,
    (id) =>
      deps[id] ??
      (id === "../shared/review" ? load("../shared/review.ts", { "./plan": load("../shared/plan.ts") }) : undefined) ??
      (id === "../shared/plan" ? load("../shared/plan.ts") : undefined) ??
      (id === "../shared/flow" ? load("../shared/flow.ts") : require(id)),
    { env },
  );
  return exports;
}
const rpc = load("../shared/board.ts");
const { registerBoard } = load("../server/board.ts", {
  "../shared/flow": load("../shared/flow.ts"),
  "../shared/board": rpc,
});
const projectId = "native-example";
const project = {
  id: "TRACKER",
  linkedBbProjectId: projectId,
  prefix: "A2",
  stages: ["QA"],
  autoStartPresetId: null,
};
const key = "A2-1";
const task = {
  id: "native",
  key,
  projectId: project.id,
  title: "Check",
  description: "",
  status: "todo",
  stage: null,
  updatedAt: "2026-12-28T12:00:00Z",
  agentNote: "private",
};

function mock(overrides = {}) {
  const calls = [];
  const handlers = new Map();
  const responses = {
    project: { projects: [project] },
    list: { tasks: [task], nextCursor: null },
    show: { task, comments: [] },
    create: { task },
    update: { task },
    comment: { comment: { taskId: task.id } },
    ...overrides,
  };
  registerBoard(
    { handle: (contract, handler) => handlers.set(contract, handler) },
    async (args) => {
      calls.push(args);
      if (args[0] === "update" && !overrides.update) {
        const updated = { ...task };
        for (const arg of args) {
          if (arg.startsWith("--status=")) updated.status = arg.slice(9);
          if (arg.startsWith("--stage=")) updated.stage = arg === "--stage=none" ? null : arg.slice(8);
        }
        return { task: updated };
      }
      const result = responses[args[0]];
      if (result instanceof Error) throw result;
      return result;
    },
  );
  return { calls, invoke: (contract, input) => handlers.get(contract)(input) };
}

test("linked project and bounded list projection", async () => {
  const { calls, invoke } = mock();
  const page = await invoke(rpc.boardList, { projectId });
  assert.deepEqual(calls, [
    ["project", "list", "--json"],
    ["list", "--project", project.id, "--limit", "100", "--json"],
  ]);
  assert.equal(page.access, "write");
  assert.equal(page.prefix, project.prefix);
  assert.equal(page.tasks[0].key, key);
  assert.equal(page.hasMore, false);
  assert.deepEqual(page.stages, ["QA"]);
  assert.equal("agentNote" in page.tasks[0], false);
  assert.equal("id" in page.tasks[0], false);
});

test("writes use fixed flags and preserve option-like text as a value", async () => {
  const { calls, invoke } = mock();
  const body = "--notify $(example)";
  await invoke(rpc.boardCreate, {
    projectId,
    title: "--attach",
    description: body,
  });
  assert.deepEqual(calls.at(-1), [
    "create",
    "--project",
    project.id,
    "--title=--attach",
    "--description=" + body,
    "--json",
  ]);
  await invoke(rpc.boardUpdate, {
    updatedAt: task.updatedAt,
    projectId,
    key,
    stage: "QA",
    status: "in_review",
  });
  assert.deepEqual(calls.at(-1), [
    "update",
    key,
    "--status=in_review",
    "--stage=QA",
    "--json",
  ]);
  await invoke(rpc.boardUpdate, { updatedAt: task.updatedAt, projectId, key, stage: null });
  assert.deepEqual(calls.at(-1), ["update", key, "--stage=none", "--json"]);
  assert.deepEqual(await invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key, body }), {
    ok: true,
  });
  assert.deepEqual(calls.at(-1), ["comment", key, "--body=" + body, "--json"]);
});

test("only ten newest matching comments, without author or thread metadata", async () => {
  const comments = Array.from({ length: 12 }, (_, i) => ({
    taskId: task.id,
    body: String(i),
    createdAt: new Date(i * 1000).toISOString(),
    threadId: "private",
  }));
  comments.push({
    taskId: "other",
    body: "foreign",
    createdAt: task.updatedAt,
  });
  const result = await mock({ show: { task, comments } }).invoke(
    rpc.boardShow,
    { projectId, key },
  );
  assert.equal(result.comments.length, 10);
  assert.deepEqual(result.comments[0], {
    body: "11",
    createdAt: comments[11].createdAt,
  });
  assert.equal(result.comments.at(-1).body, "2");
});

test("sensitive notes are rejected before any CLI call", async () => {
  const { calls, invoke } = mock();
  for (const body of ["Release decision · forged", "token=synthetic", "eyJtest.header.signature", "a".repeat(64), "b".repeat(32)]) {
    await assert.rejects(invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key, body }));
  }
  for (const fields of [{ title: "token=synthetic" }, { description: "Bearer example" }])
    await assert.rejects(invoke(rpc.boardCreate, { projectId, title: "Test", description: "", ...fields }));
  assert.equal(calls.length, 0);
});

test("rejects invalid inputs before invoking CLI", async () => {
  const { calls, invoke } = mock();
  for (const bad of ["bad-1", "A2-0", "A2-01", "A2-2 --notify", "A2-1\n"]) {
    await assert.rejects(
      invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key: bad, body: "x" }),
    );
  }
  await assert.rejects(invoke(rpc.boardUpdate, { updatedAt: task.updatedAt, projectId, key }));
  await assert.rejects(invoke(rpc.boardList, { projectId, project: "other" }));
  await assert.rejects(
    invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key, body: "x".repeat(2001) }),
  );
  assert.equal(calls.length, 0);
});

test("scope mismatches and invalid stages prevent writes, errors hide CLI details", async () => {
  for (const overrides of [
    { project: { projects: [{ ...project, linkedBbProjectId: null }] } },
    { show: { task: { ...task, key: "A2-2" }, comments: [] } },
    { show: { task: { ...task, projectId: "foreign" }, comments: [] } },
    { show: new Error("private") },
    { project: { projects: [{ ...project, stages: [] }] } },
  ]) {
    const { calls, invoke } = mock(overrides);
    await assert.rejects(
      invoke(rpc.boardUpdate, { updatedAt: task.updatedAt, projectId, key, stage: "QA" }),
      { message: "Task board request failed. Refresh before retrying." },
    );
    assert.ok(calls.every((args) => ["project", "show"].includes(args[0])));
  }
});

test("resolves the selected project anew for every request", async () => {
  const other = {
    ...project,
    linkedBbProjectId: "second",
    id: "SECOND",
    prefix: "B",
  };
  const projects = [project, other];
  const { invoke, calls } = mock({
    project: { projects },
    list: { tasks: [], nextCursor: null },
  });
  for (const selected of [project, other]) {
    const page = await invoke(rpc.boardList, {
      projectId: selected.linkedBbProjectId,
    });
    assert.equal(page.prefix, selected.prefix);
    assert.equal(calls.at(-1)[2], selected.id);
  }
  projects.pop();
  assert.equal(
    (await invoke(rpc.boardList, { projectId: "second" })).access,
    "unlinked",
  );
  assert.equal(calls.at(-1)[0], "project");
});

test("missing, ambiguous or colliding links fail before task access", async () => {
  for (const projects of [
    [],
    [project, { ...project, id: "OTHER", prefix: "Z" }],
    [
      project,
      {
        ...project,
        linkedBbProjectId: null,
        id: "OTHER",
        prefix: "Z",
        name: project.id,
      },
    ],
  ]) {
    const { invoke, calls } = mock({ project: { projects } });
    const access = projects.length ? "ambiguous" : "unlinked";
    assert.deepEqual(await invoke(rpc.boardList, { projectId }), {
      access,
      prefix: "",
      tasks: [],
      stages: [],
      hasMore: false,
    });
    await assert.rejects(invoke(rpc.boardShow, { projectId, key }));
    await assert.rejects(
      invoke(rpc.boardUpdate, { updatedAt: task.updatedAt, projectId, key, status: "todo" }),
    );
    await assert.rejects(
      invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key, body: "test" }),
    );
    await assert.rejects(
      invoke(rpc.boardCreate, { projectId, title: "Example" }),
    );
    assert.ok(calls.every((args) => args[0] === "project"));
  }
  const { invoke, calls } = mock();
  for (const input of [{}, { projectId: "" }, { projectId: "  " }])
    await assert.rejects(invoke(rpc.boardList, input));
  assert.equal(calls.length, 0);
});

test("auto-start projects remain readable but reject all writes", async () => {
  const { invoke, calls } = mock({
    project: { projects: [{ ...project, autoStartPresetId: "preset" }] },
  });
  const page = await invoke(rpc.boardList, { projectId });
  assert.equal(page.access, "readonly");
  await assert.rejects(
    invoke(rpc.boardShow, { projectId, key, requireWrite: true }),
  );
  assert.equal(page.prefix, project.prefix);
  assert.equal(page.tasks[0].key, key);
  assert.equal((await invoke(rpc.boardShow, { projectId, key })).task.key, key);
  await assert.rejects(
    invoke(rpc.boardCreate, { projectId, title: "Example" }),
  );
  await assert.rejects(
    invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key, body: "Example" }),
  );
  await assert.rejects(
    invoke(rpc.boardUpdate, { updatedAt: task.updatedAt, projectId, key, status: "done" }),
  );
  assert.ok(
    calls.every((args) => ["project", "list", "show"].includes(args[0])),
  );
});

test("foreign keys and mismatched returned membership fail closed", async () => {
  const { invoke, calls } = mock();
  await assert.rejects(invoke(rpc.boardShow, { projectId, key: "Z-1" }));
  await assert.rejects(
    invoke(rpc.boardUpdate, { updatedAt: task.updatedAt, projectId, key: "Z-1", stage: null }),
  );
  assert.ok(calls.every((args) => args[0] === "project"));
  for (const foreign of [
    { ...task, projectId: "OTHER" },
    { ...task, key: "Z-1" },
  ]) {
    const app = mock({
      list: { tasks: [foreign], nextCursor: null },
      show: { task: foreign, comments: [] },
    });
    await assert.rejects(app.invoke(rpc.boardList, { projectId }));
    await assert.rejects(
      app.invoke(rpc.boardComment, { updatedAt: task.updatedAt, projectId, key, body: "Example" }),
    );
    assert.ok(app.calls.every((args) => args[0] !== "comment"));
  }
});

test("unavailable board schemas exclude stale data and CLI failures stay errors", async () => {
  const empty = {
    access: "unlinked",
    prefix: "",
    tasks: [],
    stages: [],
    hasMore: false,
  };
  for (const invalid of [
    { prefix: project.prefix },
    { tasks: [rpc.boardCreate.output.parse(task)] },
    { stages: ["QA"] },
    { hasMore: true },
    { access: "write" },
  ]) {
    assert.equal(
      rpc.boardList.output.safeParse({ ...empty, ...invalid }).success,
      false,
    );
  }
  await assert.rejects(
    mock({ project: new Error("offline") }).invoke(rpc.boardList, {
      projectId,
    }),
  );
});

test("CLI uses a custom bridge with its own wrapper or the default wrapper", async () => {
  const path = require("node:path");
  const home = path.resolve("fixture-home");
  const custom = path.resolve("custom install", "bridge.json");
  for (const [bridge, installed] of [
    [custom, true],
    [custom, false],
    [undefined, false],
  ]) {
    const calls = [];
    const execFile = (file, args, options, callback) => {
      calls.push({ file, args, options });
      callback(null, { stdout: JSON.stringify({ projects: [] }) });
    };
    const adapter = load(
      "../server/board.ts",
      {
        "../shared/flow": load("../shared/flow.ts"),
        "../shared/board": rpc,
        "node:os": { homedir: () => home },
        "node:fs": { existsSync: () => installed },
        "node:child_process": { execFile },
      },
      { PASEO_TASKS_BRIDGE_FILE: bridge, UNRELATED: "private" },
    );
    const handlers = new Map();
    adapter.registerBoard({
      handle: (contract, handler) => handlers.set(contract, handler),
    });
    await handlers.get(rpc.boardList)({ projectId });
    assert.equal(calls.length, 1);
    const { file, args, options } = calls[0];
    const base = installed
      ? path.dirname(custom)
      : path.join(home, ".paseo/plugin-data/tasks");
    assert.equal(file, path.join(base, "bin", "paseo-tasks"));
    assert.deepEqual(args, ["project", "list", "--json"]);
    assert.equal(options.shell, false);
    assert.equal(options.env.PASEO_TASKS_BRIDGE_FILE, bridge);
    assert.equal(options.env.UNRELATED, undefined);
  }
});
test("large CLI responses survive a fast exit", async () => {
  const fs = require("node:fs"),
    path = require("node:path");
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "board-"));
  try {
    const bin = path.join(dir, "bin");
    fs.mkdirSync(bin);
    fs.writeFileSync(
      path.join(bin, "paseo-tasks"),
      `#!/usr/bin/env node
 const task=${JSON.stringify(task)}
 const tasks=Array.from({length:100},(_,i)=>({...task,key:"A2-"+(i+1),description:"a".repeat(2000)}))
 process.stdout.write(JSON.stringify(process.argv[2]==="project"?{projects:[${JSON.stringify(project)}]}:{tasks,nextCursor:null}))
 process.exit(0)`,
      { mode: 0o700 },
    );
    const adapter = load(
      "../server/board.ts",
      { "../shared/board": rpc },
      {
        PATH: process.env.PATH,
        PASEO_TASKS_BRIDGE_FILE: path.join(dir, "bridge.json"),
      },
    );
    const handlers = new Map();
    adapter.registerBoard({ handle: (r, f) => handlers.set(r, f) });
    const result = await handlers.get(rpc.boardList)({ projectId });
    assert.equal(result.tasks.length, 100);
    assert.equal(result.tasks[99].description.length, 2000);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("desk links require exact project, workspace, thread and task membership", async () => {
  const threadId = "6df07c59-9923-4c3a-a69c-2b30a35226df";
  const workspaceId = "w";
  const input = { projectId, threadId, workspaceId };
  const attachment = { threadId, workspaceId, taskId: task.id };
  const { invoke } = mock({
    context: { sessionTasks: [task, { ...task, projectId: "foreign" }] },
    show: { task, comments: [], taskThreads: [attachment] },
  });
  assert.deepEqual(await invoke(rpc.deskLinks, input), [
    { key, title: task.title, status: "todo", idea: false },
  ]);
  assert.deepEqual(
    await invoke(rpc.deskLinks, { ...input, workspaceId: "other" }),
    [],
  );
  assert.deepEqual((await invoke(rpc.boardShow, { projectId, key })).threads, [
    threadId,
  ]);
  await assert.rejects(invoke(rpc.deskLinks, { ...input, threadId: "--flag" }));
});

test("link verifies live workspace and the post-write receipt, and repeats safely", async () => {
  const threadId = "6df07c59-9923-4c3a-a69c-2b30a35226df",
    workspaceId = "w";
  const input = {
    projectId,
    key,
    threadId,
    workspaceId,
    updatedAt: task.updatedAt,
  };
  const handlers = new Map(),
    links = [];
  let count = 0,
    deliver = false;
  const handle = (s) => ({ refresh: async () => {}, current: () => s });
  const agent = {
    id: threadId,
    workspaceId,
    status: "idle",
    background: false,
  };
  const context = {
    paseo: {
      agents: { ref: () => handle(agent) },
      workspaces: { ref: () => handle({ id: workspaceId, projectId }) },
    },
  };
  registerBoard({ handle: (r, h) => handlers.set(r, h) }, async (args) => {
    if (args[0] === "project") return { projects: [project] };
    if (args[0] === "show") return { task, taskThreads: links, comments: [] };
    if (args[0] === "context") return { sessionTasks: [] };
    if (args[0] === "attach") {
      count++;
      assert.deepEqual(args, ["attach", key, "--thread", threadId, "--json"]);
      if (deliver) links.push({ threadId, workspaceId, taskId: task.id });
      return {};
    }
    throw Error();
  });
  const attach = () => handlers.get(rpc.attachThread)(input, context);
  agent.background = true;
  await assert.rejects(attach());
  agent.background = false;
  await assert.rejects(
    handlers.get(rpc.attachThread)({ ...input, workspaceId: "other" }, context),
  );
  assert.equal(count, 0);
  await assert.rejects(attach());
  deliver = true;
  assert.deepEqual(await attach(), { ok: true });
  assert.deepEqual(await attach(), { ok: true });
  assert.equal(count, 2);
});
test("capacity excludes stale, ambiguous and unavailable reports and account details", async () => {
  const handlers = new Map();
  registerBoard({ handle: (r, h) => handlers.set(r, h) }, async () => ({
    projects: [project],
  }));
  const report = {
    providerId: "demo",
    status: "available",
    account: "private",
    fetchedAt: new Date().toISOString(),
    windows: [
      { remainingPct: 83 }, { remainingPct: 9, durationSeconds: 18000 },
      { remainingPct: -1 }, { remainingPct: 101 }, { remainingPct: NaN },
      { remainingPct: 0, resetsAt: "invalid" }, { remainingPct: 0, resetsAt: "2020-01-01T00:00:00Z" },
    ],
  };
  const providers = [
    report,
    { ...report, providerId: "old", fetchedAt: "2020-01-01T00:00:00Z" },
    { ...report, providerId: "absent", status: "error" },
    { ...report, providerId: "codex", windows: [{ remainingPct: 0, label: "private" }] },
    { ...report, providerId: "private@example.test", windows: [{ remainingPct: 0.2 }] },
    ...Array(2).fill({ ...report, providerId: "duplicate" }),
  ];
  const rows = await handlers.get(rpc.capacity)(
    { projectId },
    { paseo: { providers: { listUsage: async () => ({ providers }) } } },
  );
  assert.deepEqual(rows, [
    { provider: "Other provider", remaining: 9, reset: null, at: report.fetchedAt, interval: 18000 },
    { provider: "Codex", remaining: 0, reset: null, at: report.fetchedAt, interval: null },
    { provider: "Other provider", remaining: 0.2, reset: null, at: report.fetchedAt, interval: null },
  ]);
  const quota = handlers.get(rpc.quotaAlerts);
  const host = { paseo: { providers: { listUsage: async () => ({ providers }) } } };
  assert.deepEqual(await quota({ projects: [projectId, projectId] }, host), [rows[1]]);
  assert.deepEqual(await quota({ projects: ["unlinked"] }, host), []);
});
test("session readings omit private fields and reject other workspaces", async () => {
  const handlers = new Map();
  registerBoard({ handle: (r, h) => handlers.set(r, h) });
  const input = {
    projectId,
    threadId: "6df07c59-9923-4c3a-a69c-2b30a35226df",
    workspaceId: "w",
  };
  const handle = (s) => ({ refresh: async () => {}, current: () => s });
  const context = {
    paseo: {
      agents: {
        ref: () =>
          handle({
            id: input.threadId,
            workspaceId: "w",
            status: "idle",
            lastUsage: { totalCostUsd: 0, inputTokens: 20, private: "hidden" },
          }),
      },
      workspaces: { ref: () => handle({ id: "w", projectId }) },
    },
  };
  const invoke = handlers.get(rpc.sessionMetrics);
  assert.deepEqual(await invoke(input, context), {
    inputTokens: 20,
    totalCostUsd: 0,
  });
  await assert.rejects(invoke({ ...input, projectId: "other" }, context));
});

test("manual starts reserve before delivery, survive lost replies and reject a stale target", async (t) => {
  const fs = require("node:fs"),
    os = require("node:os"),
    path = require("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "team-start-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const workspaceId = "w",
    directory = dir;
  let closed = false, background = 0;
  const spec = load("../shared/flow.ts").assignment(
    task,
    "demo",
    "model",
    "reviewer",
  );
  const request = {
    projectId,
    workspaceId,
    directory,
    provider: "demo",
    model: "model",
    task,
    role: "reviewer",
    preview: spec.prompt,
  };
  let status = "todo",
    count = 0,
    lose = false,
    id = "";
  const links = [];
  const prerequisite = { ...task, id: "dependency", key: "A2-2", status: "done" };
  const cli = async ([cmd, k, flag, threadId]) => {
    if (cmd === "show" && k === prerequisite.key)
      return { task: prerequisite, taskThreads: [], comments: [] };
    if (cmd === "project") return { projects: [project] };
    if (cmd === "show")
      return { task: { ...task, status }, taskThreads: links, comments: [] };
    if (cmd === "attach") {
      links.push({ taskId: task.id, workspaceId, threadId });
      return {};
    }
    if (cmd === "update") {
      status = "in_progress";
      return { task: { ...task, status } };
    }
    throw Error();
  };
  const host = {
    paseo: {
      workspaces: {
        ref: () => ({
          refresh: async () => {},
          directory,
          current: () => ({ id: workspaceId, projectId }),
          agents: {
            create: async (o) => {
              count++;
              id = o.agentId;
              assert.equal(o.prompt, count === 1 ? planned.prompt : spec.prompt);
              if (lose) throw Error();
              return { id };
            },
          },
        }),
      },
      agents: {
        ref: () => ({
          refresh: async () => {},
          current: () => ({
            id,
            workspaceId,
            labels: spec.labels,
            backgroundWork: { count: background },
            status: closed ? "closed" : "running",
          }),
        }),
      },
    },
  };
  function session() {
    const handlers = new Map();
    registerBoard({ handle: (r, h) => handlers.set(r, h) }, cli, dir);
    return (r, q) => handlers.get(r)(q, host);
  }
  const run = session();
  for (const delta of [
    { workspaceId: "wrong" },
    { directory: "/other" },
    { preview: "modified" },
    { provider:"grok", preview:load("../shared/flow.ts").assignment(task,"grok","model","reviewer").prompt },
    { role: "builder" },
  ])
    await assert.rejects(run(rpc.startAssignment, { ...request, ...delta }));
  const brief = {
    key, step: 2, revision: 1, title: "Check", owner: "Reviewer",
    goal: "Test", acceptance: "Green", reviewer: "", skills: "", practice: "Verify",
    prerequisites: [{ key: prerequisite.key, updatedAt: prerequisite.updatedAt }],
  };
  const planned = load("../shared/flow.ts").assignment(task, "demo", "model", "reviewer", brief);
  const plannedRequest = { ...request, plan: brief, preview: planned.prompt };
  const unsafe = { ...brief, workspacePractice: "token=synthetic" };
  await assert.rejects(run(rpc.startAssignment, { ...request, plan: unsafe,
    preview: load("../shared/flow.ts").assignment(task, "demo", "model", "reviewer", unsafe).prompt }));
  prerequisite.status = "in_progress";
  await assert.rejects(run(rpc.startAssignment, plannedRequest));
  prerequisite.status = "done";
  prerequisite.updatedAt = "2026-12-29T12:00:00Z";
  await assert.rejects(run(rpc.startAssignment, plannedRequest));
  prerequisite.updatedAt = task.updatedAt;
  await assert.rejects(run(rpc.startAssignment, { ...plannedRequest, preview: spec.prompt }));
  assert.equal(count, 0);
  const transfer = path.join(dir, require("node:crypto").createHash("sha256").update(task.id).digest("hex") + ".transfer");
  fs.mkdirSync(transfer + ".lock");
  await assert.rejects(session()(rpc.startAssignment, plannedRequest));
  fs.rmdirSync(transfer + ".lock");
  fs.writeFileSync(transfer, "unconfirmed");
  await assert.rejects(session()(rpc.startAssignment, plannedRequest));
  assert.equal(count, 0);
  fs.unlinkSync(transfer);
  const both = await Promise.allSettled([
    run(rpc.startAssignment, plannedRequest),
    run(rpc.startAssignment, plannedRequest),
  ]);
  assert.equal(count, 1);
  assert.equal(
    both.filter((x) => x.status === "fulfilled" && x.value.state === "linked")
      .length,
    1,
  );
  assert.equal(status, "in_progress");
  assert.equal(links[0].threadId, id);
  links.length = 0;
  status = "todo";
  const target = { projectId, workspaceId, directory };
  assert.deepEqual(await session()(rpc.checkoutStatus, target), {
    state: "reserved", owner: { key, role: "reviewer", session: id.slice(0, 8), reason: "session" },
  });
  await assert.rejects(session()(rpc.startAssignment, request));
  closed = true;
  background = 1;
  assert.equal((await session()(rpc.checkoutStatus, target)).owner.reason, "background");
  await assert.rejects(session()(rpc.startAssignment, request));
  background = 0;
  assert.deepEqual(await session()(rpc.checkoutStatus, target), { state: "available" });
  lose = true;
  assert.equal((await run(rpc.startAssignment, request)).state, "unconfirmed");
  const restarted = session();
  assert.equal(
    (await restarted(rpc.boardShow, { projectId, key })).pending,
    id,
  );
  await assert.rejects(restarted(rpc.startAssignment, request));
  assert.equal((await restarted(rpc.checkoutStatus, target)).owner.reason, "delivery");
  const owner = path.join(dir, fs.readdirSync(dir).find(f => f.startsWith("writer-")));
  const claim = JSON.parse(fs.readFileSync(owner, "utf8"));
  fs.writeFileSync(owner, JSON.stringify({ ...claim, projectId: "foreign" }));
  assert.deepEqual(await restarted(rpc.checkoutStatus, target), { state: "reserved" });
  fs.writeFileSync(owner, "{");
  assert.deepEqual(await restarted(rpc.checkoutStatus, target), { state: "unknown" });
  await assert.rejects(restarted(rpc.startAssignment, request));
  fs.mkdirSync(owner + ".lock");
  assert.deepEqual(await restarted(rpc.checkoutStatus, target), { state: "locked" });
  await assert.rejects(restarted(rpc.startAssignment, request));
  assert.equal(count, 2);
  // A late attachment appears after the reply was lost. Reconcile only the
  // exact original session, even when a second instance handles the request.
  fs.rmdirSync(owner + ".lock");
  fs.writeFileSync(owner, JSON.stringify(claim));
  closed = false;
  const reconcile = () => restarted(rpc.attachThread, {
    projectId, workspaceId, threadId: id, key, updatedAt: task.updatedAt, verifyOnly: true,
  });
  await assert.rejects(reconcile());
  links.push({ taskId: task.id, workspaceId: "different", threadId: id });
  await assert.rejects(reconcile());
  assert.equal((await restarted(rpc.boardShow, { projectId, key })).pending, id);
  links[0].workspaceId = workspaceId;
  assert.deepEqual(await reconcile(), { ok: true });
  assert.equal((await restarted(rpc.boardShow, { projectId, key })).pending, undefined);
  assert.equal(links.length, 1);
  assert.equal(count, 2);
});

test("different tasks share a durable checkout claim across aliases and plugin instances", async (t) => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "team-owner-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const main = path.join(root, "main");
  const nested = path.join(main, "sub");
  const alias = path.join(root, "alias");
  const other = path.join(root, "other");
  fs.mkdirSync(nested, { recursive: true });
  fs.mkdirSync(path.join(main, ".git"));
  fs.symlinkSync(nested, alias);
  fs.mkdirSync(other);
  fs.writeFileSync(path.join(other, ".git"), "gitdir: ../main/.git/worktrees/other");
  const starts = [];
  const assignment = load("../shared/flow.ts").assignment;
  function instance(n, directory, next = directory, workspaceId = "w" + n) {
    const item = { ...task, id: "task-" + n, key: "A2-" + n };
    const handlers = new Map();
    const cli = async ([cmd]) => {
      if (cmd === "project") return { projects: [project] };
      if (cmd === "show") return { task: item, taskThreads: [], comments: [] };
      throw Error();
    };
    registerBoard({ handle: (r, h) => handlers.set(r, h) }, cli, path.join(root, "claims"));
    const target = { projectId, workspaceId, directory };
    let reads = 0;
    const host = { paseo: { workspaces: { ref: () => ({
      refresh: async () => {},
      current: () => ({ id: target.workspaceId, projectId }),
      directory: reads++ ? next : directory,
      agents: { create: async () => {
        starts.push(n);
        throw Error("lost reply");
      } },
    }) } } };
    return {
      start: () => handlers.get(rpc.startAssignment)({
        ...target, task: item, role: "builder", provider: "demo", model: "model",
        preview: assignment(item, "demo", "model", "builder").prompt,
      }, host),
      check: () => handlers.get(rpc.checkoutStatus)(target, host),
    };
  }
  await assert.rejects(instance(5, main, other).start());
  assert.deepEqual(await instance(6, path.join(root, "missing")).check(), { state: "unknown" });
  const results = await Promise.allSettled([
    instance(1, main).start(), instance(2, alias).start(), instance(3, other).start(),
  ]);
  assert.equal(results.filter(r => r.value?.state === "unconfirmed").length, 2);
  assert.equal(starts.length, 2);
  assert.ok(starts.includes(3));
  const clean = path.join(root, "clean");
  fs.mkdirSync(clean);
  const retry = instance(3, clean, clean, "different-workspace");
  assert.deepEqual(await retry.check(), { state: "available" });
  await assert.rejects(retry.start());
  assert.deepEqual(await retry.check(), { state: "available" });
  assert.deepEqual(await instance(4, nested).check(), { state: "reserved" });
  await assert.rejects(instance(4, nested).start());
  assert.equal(starts.length, 2);
});

test("host rejects stale edits and proposals before any write", async () => {
  for (const delta of [{ idea: true }, { updatedAt: "2026-12-29T12:00:00Z" }]) {
    const { invoke, calls } = mock({ show: { task: { ...task, ...delta }, comments: [] } });
    const target = { projectId, key, updatedAt: task.updatedAt };
    await assert.rejects(invoke(rpc.boardUpdate, { ...target, status: "done" }));
    await assert.rejects(invoke(rpc.boardComment, { ...target, body: "Reviewed" }));
    assert.equal(calls.filter(([cmd]) => cmd === "show").length, 2);
    assert.ok(calls.every(([cmd]) => ["project", "show"].includes(cmd)));
  }
});

test("only one simultaneous task edit reaches the CLI and its result is checked", async () => {
  const { invoke, calls } = mock();
  const target = { projectId, key, updatedAt: task.updatedAt, status: "done" };
  const results = await Promise.allSettled([
    invoke(rpc.boardUpdate, target),
    invoke(rpc.boardUpdate, { ...target, status: "on_hold" }),
  ]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(calls.filter(([cmd]) => cmd === "update").length, 1);
  await assert.rejects(mock({ update: { task } }).invoke(rpc.boardUpdate, target));
});

test("the inbox only returns one short plain note with no task or account metadata", async () => {
  for (const body of [
    "Leave this permission for Paseo.", "first line\nprivate transcript",
    "/tmp/fixture", "Bearer abc", "test@example.com", "https://example.com",
    "password=synthetic", "sk-fake-key", "a".repeat(121),
  ]) {
    const comments = [
      { taskId: task.id, body, createdAt: task.updatedAt },
      { taskId: "foreign", body: "Wrong task", createdAt: task.updatedAt },
    ];
    const { invoke } = mock({ show: { task, comments } });
    assert.deepEqual(await invoke(rpc.inboxNote, { projectId, key }), {
      key, note: body.startsWith("Leave") ? body : null,
    });
  }
});

test("owner approval rechecks every linked writer and never changes a session", async (t) => {
  const handlers = new Map(), writes = [];
  const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "team-transfer-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const workspaceId = "w";
  const threads = [crypto.randomUUID(), crypto.randomUUID()];
  let lose = false;
  const taskThreads = threads.map(threadId => ({ threadId, workspaceId, taskId: task.id }));
  const comments = [];
  const restart = () => registerBoard({ handle: (rpc, handler) => handlers.set(rpc, handler) }, async ([cmd]) => {
    if (cmd === "project") return { projects: [project] };
    if (cmd === "show") return { task, taskThreads, comments };
    writes.push(cmd);
    if (lose) throw Error();
    return { comment: { taskId: task.id } };
  }, dir);
  restart();
  let status = "idle", count = 0, missing = false;
  const ref = current => ({ refresh: async () => {}, current });
  const host = { paseo: {
    workspaces: { ref: () => ({ ...ref(() => ({ id: workspaceId, projectId })), directory: dir }) },
    agents: { ref: id => ref(() => missing ? null : ({
      id, workspaceId, status: id === threads[0] ? "closed" : status,
      backgroundWork: { count },
    })) },
  } };
  const q = { projectId, key, updatedAt: task.updatedAt };
  let submission = crypto.randomUUID();
  const draft = key + " · Handoff\nNext step: Verify\nTask revision · " + task.updatedAt +
    "\nApproved next owner · Reviewer";
  const check = async () => {
    const result = await handlers.get(rpc.writerStatus)({ ...q, body: draft, workspaceId, directory: dir }, host);
    if (result.submission) submission = result.submission;
    return result.state;
  };
  const post = (text = draft) => handlers.get(rpc.boardComment)({
    ...q, approvedOwner: "Reviewer",
    approval: { workspaceId, directory: dir, submission, independentWritersStopped: true },
    body: text + "\nSubmission · " + submission,
  }, host);
  assert.equal(await check(), "open");
  await assert.rejects(post());
  status = "closed";
  count = 1;
  assert.equal(await check(), "open");
  await assert.rejects(post());
  count = 0;
  missing = true;
  assert.equal(await check(), "unknown");
  await assert.rejects(post());
  missing = false;
  assert.equal(await check(), "stopped");
  status = "running";
  await assert.rejects(post());
  status = "closed";
  const receipt = path.join(dir, crypto.createHash("sha256").update(task.id).digest("hex"));
  fs.writeFileSync(receipt, threads[0]);
  assert.equal(await check(), "pending");
  await assert.rejects(post());
  fs.unlinkSync(receipt);
  assert.deepEqual(writes, []);
  assert.equal(await check(), "stopped");
  await assert.rejects(post(draft.replace("Verify", "Deploy")));
  await assert.rejects(post());
  assert.deepEqual(writes, []);
  assert.equal(await check(), "stopped");
  taskThreads.pop();
  await assert.rejects(post());
  assert.equal(await check(), "stopped");
  assert.deepEqual(await post(), { ok: true });
  await assert.rejects(post());
  assert.deepEqual(writes, ["comment"]);
  lose = true;
  assert.equal(await check(), "stopped");
  await assert.rejects(post());
  assert.equal(await check(), "pending");
  await assert.rejects(post());
  restart();
  assert.equal(await check(), "pending");
  comments.push({ taskId: task.id, createdAt: task.updatedAt, body: key +
    " · Handoff\nNext step: Verify\nTask revision · " + task.updatedAt +
    "\nApproved next owner · Reviewer\nSubmission · " + crypto.randomUUID() });
  assert.equal(await check(), "pending");
  comments[0].body = comments[0].body.slice(0, -36) + submission;
  assert.equal(await check(), "stopped");
  assert.deepEqual(writes, ["comment", "comment"]);
});

test("review context reads the checked checkout and only scoped linked models", async (t) => {
  const handlers = new Map(), fs = require("node:fs"), path = require("node:path");
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "team-review-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => require("node:child_process").execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "--quiet");
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "core.hooksPath=/dev/null", "commit", "--no-gpg-sign", "--allow-empty", "-m", "Fixture");
  const workspaceId = "w";
  const ids = Array.from({ length: 3 }, () => require("node:crypto").randomUUID());
  const taskThreads = ids.map(threadId => ({ threadId, taskId: task.id, workspaceId }));
  registerBoard({ handle: (rpc, handler) => handlers.set(rpc, handler) }, async ([cmd]) => {
    if (cmd === "project") return { projects: [project] };
    if (cmd === "show") return { task, taskThreads, comments: [] };
    assert.fail("Unexpected write");
  }, dir);
  const host = { paseo: {
    workspaces: { ref: () => ({ directory: dir, refresh: async () => {}, current: () => ({ id: workspaceId, projectId }) }) },
    agents: { ref: id => ({ refresh: async () => {}, current: () => ({
      id, workspaceId: id === ids[2] ? "other" : workspaceId,
      labels: { task: key, role: id === ids[0] ? "builder" : "reviewer" },
      model: id === ids[0] ? "example" : "private@example.test",
      currentModeId: id === ids[1] ? "read-only" : "auto",
    }) }) },
  } };
  const get = changes => handlers.get(rpc.reviewContext)({
    projectId, workspaceId, key, directory: dir, updatedAt: task.updatedAt, ...changes,
  }, host);
  const result = await get({});
  assert.equal(result.revision, git("rev-parse", "HEAD"));
  assert.deepEqual(result.sessions, [
    { id: ids[0], reviewer: false, readOnly: false, model: "example" },
    { id: ids[1], reviewer: true, readOnly: true, model: "Unknown" },
  ]);
  await assert.rejects(get({ directory: "/other" }));
  await assert.rejects(get({ updatedAt: "2026-01-01T12:00:00Z" }));
});

test("release decisions require the reviewed scope, current HEAD and one-use approval across restarts", async t => {
  const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "team-decision-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => require("node:child_process").execFileSync("git", args, {
    cwd: dir, encoding: "utf8",
  }).trim();
  git("init", "--quiet");
  const commit = () => git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "core.hooksPath=/dev/null", "commit", "--no-gpg-sign", "--allow-empty", "-m", "Fixture");
  commit();
  const workspaceId = "w", writer = crypto.randomUUID(), reviewer = crypto.randomUUID();
  const taskThreads = [writer, reviewer].map(threadId => ({ threadId, workspaceId, taskId: task.id }));
  let readonly = true, delivered = "", calls = 0;
  const comments = [];
  const host = { paseo: {
    workspaces: { ref: () => ({ directory: dir, refresh: async () => {}, current: () => ({ id: workspaceId, projectId }) }) },
    agents: { ref: id => ({ refresh: async () => {}, current: () => ({
      id, workspaceId, model: "fixture", labels: { task: key, role: id === writer ? "builder" : "reviewer" },
      currentModeId: id === reviewer && readonly ? "read-only" : "auto",
    }) }) },
  } };
  function restart() {
    const handlers = new Map();
    registerBoard({ handle: (rpc, handler) => handlers.set(rpc, handler) }, async ([cmd, k, arg]) => {
      if (cmd === "project") return { projects: [project] };
      if (cmd === "show") return { task, taskThreads, comments };
      if (cmd === "comment") {
        calls++;
        delivered = arg.slice("--body=".length);
        throw Error("Reply lost");
      }
      assert.fail("Unexpected operation");
    }, path.join(dir, ".receipts"));
    return (method, q) => handlers.get(method)(q, host);
  }
  let invoke = restart();
  const scope = { projectId, workspaceId, key, directory: dir, updatedAt: task.updatedAt };
  const draft = { writer, reviewer, revision: git("rev-parse", "HEAD"), independent: true, resolved: true,
    goal: "Test fixture", change: "Improve labels", checks: "Browser passed", evidence: "Case 4",
    finding: "", fix: "", recheck: "Verified", limits: "Native pending", rollback: "Restore archive",
    scope: "Desktop", maintenance: "Team checks mobile" };
  const { assess } = load("../shared/review.ts", { "./plan": load("../shared/plan.ts") });
  const request = async () => {
    const context = await invoke(rpc.reviewContext, scope);
    draft.revision = context.revision;
    return { ...scope, draft: { ...draft }, reviewed: assess(task, context, draft).body };
  };
  const send = (q, preview) => invoke(rpc.releaseDecision, { ...q,
    approval: preview && { confirmed: true, submission: preview.submission } });
  let q = await request();
  const interrupted = await send(q);
  const transfer = path.join(dir, ".receipts", crypto.createHash("sha256").update(task.id).digest("hex") + ".transfer");
  fs.writeFileSync(transfer, "unconfirmed");
  await assert.rejects(send(q, interrupted));
  await assert.rejects(request());
  fs.unlinkSync(transfer);
  await assert.rejects(send(q, interrupted));
  const changed = await send(q);
  assert.equal(changed.state, "preview");
  draft.scope = "All clients";
  await assert.rejects(send(await request(), changed));
  await assert.rejects(send(q, changed));
  const stale = await send(q);
  commit();
  await assert.rejects(send(q, stale));
  draft.scope = "Desktop";
  q = await request();
  const mode = await send(q);
  readonly = false;
  await assert.rejects(send(q, mode));
  readonly = true;
  const preview = await send(q);
  assert.equal(calls, 0);
  await assert.rejects(send(q, preview));
  assert.equal(delivered, preview.body);
  assert.ok(delivered.includes(draft.maintenance));
  invoke = restart();
  assert.equal((await send(q)).state, "held");
  comments.push({ taskId: task.id, body: delivered, createdAt: task.updatedAt });
  assert.equal((await send(q)).state, "recorded");
  assert.equal(calls, 1);
});

for (const automatic of ["missing inventory", "alias", "ambiguous", "signal", "stop", "default", true, false]) test(typeof automatic === "string"
  ? "managed worker handoff · " + automatic : automatic
  ? "managed timer advances once per completed task and stops at the end of scope"
  : "managed approval freezes scope, gates quota and serializes independent review across holds", async t => {
  const fs = require("node:fs");
  const directory = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "managed-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const workspaceId = "w";
  const target = { projectId, workspaceId, directory };
  const tasks = [{ ...task }, { ...task, key: "A2-2", id: "review" }];
  const threads = [[], []];
  const agents = new Map();
  let remainingPct = null, lose = false;
  const author = typeof automatic === "string" ? "codex-second" : "codex";
  const quotaSources = automatic === "alias" ? ["second-codex-usage"] :
    automatic === "ambiguous" ? ["codex-second","second-codex-usage"] : [author,"claude"];
  const queue = {held:false,items:[]};
  const entry = { turnId:"turn", seqEnd:4, provider:author, timestamp:task.updatedAt,
    item:{type:"assistant_message",text:"Evidence: Unit tests passed with exit 0.\nTEAM HANDOFF A2-1 revision 1 step 1"} };
  const prompts = [];
  let duringQuota = () => {};
  const host = { paseo: {
    providers: { listUsage: async () => ({ fetchedAt:new Date().toISOString(), providers: (await duringQuota(), quotaSources).map(providerId => ({
      providerId, status: "available", fetchedAt: automatic === "alias" ? undefined : new Date().toISOString(), windows: [{ remainingPct }],
    })) }) },
    agents: { ref: id => ({ refresh: async () => {}, current: () => agents.get(id),
      queue:{ list:async () => queue },
      timeline:{ refetch:async () => ({agentId:id,agent:agents.get(id),hasNewer:false,
        entries:[entry],window:{maxSeq:4},epoch:"epoch"}) },
    }) },
    workspaces: { ref: () => ({
      directory, refresh: async () => {}, current: () => ({ id: workspaceId, projectId }),
      agents: { create: async ({agentId:id, labels, prompt}) => {
        prompts.push(prompt);
        agents.set(id, { id, labels, workspaceId, status:"running", backgroundWork:{ count:0 } });
        if (lose) throw Error();
        return {id};
      } },
    }) },
  }};
  const cli = async ([cmd,k,,threadId]) => {
    if (cmd === "project") return { projects:[project] };
    const i = tasks.findIndex(a => a.key === k);
    if (cmd === "show") return { task: tasks[i], taskThreads: threads[i], comments:[] };
    if (cmd === "attach") return threads[i].push({ taskId:tasks[i].id, threadId, workspaceId });
    if (cmd === "update") {
      tasks[i].status = "in_progress";
      return { task:tasks[i] };
    }
    throw Error();
  };
  function session() {
    const handlers = new Map();
    const dispose = registerBoard({ handle:(r,h) => handlers.set(r,h) },cli,directory);
    t.after(dispose);
    return (action,runId,scope) => handlers.get(rpc.managed)({ ...target,action,runId,scope },host);
  }
  const run = session();
  const {newStep} = load("../shared/plan.ts");
  const scope = { tasks: structuredClone(tasks), plan:{
    revision:1, next:3, confirmed:true, goal:"Check", workspacePractice:"",
    steps: tasks.map((a,i) => ({ ...newStep(i+1), boardKey:a.key, workspace:workspaceId,
      owner:"Owner", title:a.title, acceptance:"Tests", model:"model", after:i?[1]:[],
      provider:i?"claude":author, role:i?"reviewer":"builder" })),
  }};
  if (typeof automatic === "string") {
    if (automatic === "alias" || automatic === "ambiguous") {
      scope.plan.steps[0].provider = "codex-second";
      remainingPct = 80;
      const initial = await run("approve",undefined,scope);
      assert.equal(initial.state, automatic === "alias" ? "running" : "held");
      assert.equal(agents.size, automatic === "alias" ? 1 : 0);
      return;
    }
    scope.workerHandoff = automatic !== "default";
    if (automatic === "signal") {
      for (const provider of ["grok", "unknown"]) {
        const rejected = structuredClone(scope);
        Object.assign(rejected.plan.steps[1], {provider, role:"builder"});
        await assert.rejects(run("approve",undefined,rejected));
      }
      const supervised = structuredClone(scope);
      supervised.plan.steps[0].provider = "codex";
      await assert.rejects(run("approve",undefined,supervised));
      assert.equal(agents.size,0);
    }
    remainingPct = 80;
    const {runId,threadId} = await run("approve",undefined,scope);
    const worker = agents.get(threadId);
    Object.assign(worker, { status:"idle",provider:author,model:"model",cwd:directory,
      pendingPermissions:[],updatedAt:task.updatedAt,lastUserMessageAt:task.updatedAt });
    async function check() {
      await run("pause",runId);
      return run("resume",runId);
    }
    if (automatic === "missing inventory") {
      delete worker.backgroundWork;
      const blocked = await check();
      assert.equal(blocked.state, "held");
      assert.match(blocked.message, /cannot verify background work/);
      assert.equal(blocked.completed, 0);
      assert.equal(agents.size, 1);
      return;
    }
    if (automatic === "default") {
      assert.doesNotMatch(prompts[0],/TEAM HANDOFF/);
      assert.equal((await check()).completed,0);
      assert.equal(agents.size,1);
      return;
    }
    assert.match(prompts[0],/TEAM HANDOFF A2-1 revision 1 step 1/);
    if (automatic === "stop") {
      duringQuota = () => run("stop",runId);
      assert.equal((await check()).state,"stopped");
      assert.equal(agents.size,1);
      return;
    }
    for (const [object,field,value] of [
      [queue,"held",true], [queue,"items",[{}]], [worker,"nextTurnPending",true],
      [worker,"pendingPermissions",[{}]], [worker,"pendingPermissions",undefined],
      [worker,"activeTurn",{}], [worker,"status","running"], [worker,"backgroundWork",{ count:1 }],
      [worker,"provider","claude"], [worker,"model","other"], [worker,"cwd","elsewhere"],
      [entry,"seqEnd",3], [entry.item,"type","user_message"],
      [entry.item,"text","TEAM HANDOFF A2-1 revision 1 step 1"],
      [entry.item,"text",entry.item.text.replace("A2-1","A2-2")],
      [entry.item,"text",entry.item.text.replace("revision 1","revision 2")],
      [entry.item,"text",entry.item.text.replace("Unit tests passed with exit 0.","[check and result]")],
    ]) {
      const before = object[field];
      object[field] = value;
      assert.equal((await check()).completed,0,field);
      assert.equal(agents.size,1);
      object[field] = before;
    }
    duringQuota = () => { queue.items = [{}]; };
    assert.equal((await check()).state,"held");
    assert.equal(agents.size,1);
    queue.items = [];
    duringQuota = () => { tasks[1].updatedAt = "2026-12-29T00:00:00Z"; };
    assert.equal((await run("resume",runId)).state,"held");
    assert.equal(agents.size,1);
    tasks[1].updatedAt = task.updatedAt;
    duringQuota = () => {};
    const next = await run("resume",runId);
    assert.equal(next.state,"running");
    assert.equal(agents.size,2);
    assert.doesNotMatch(prompts[1],/TEAM HANDOFF/);
    assert.match(prompts[1],/A2-1 handed off or done/);
    assert.equal(tasks[0].status,"in_progress");
    assert.equal(worker.status,"idle");
    assert.doesNotMatch(JSON.stringify(next),/Unit tests/);
    agents.get(next.threadId).status = "closed";
    tasks[1].status = "done";
    entry.turnId = "later-turn";
    assert.equal((await check()).state,"held");
    entry.turnId = "turn";
    assert.equal((await run("resume",runId)).state,"complete");
    const handlers = new Map();
    t.after(registerBoard({handle:(r,h) => handlers.set(r,h)},cli,directory));
    assert.equal((await handlers.get(rpc.checkoutStatus)(target,host)).state,"reserved");
    worker.status = "closed";
    assert.equal((await handlers.get(rpc.checkoutStatus)(target,host)).state,"available");
    return;
  }
  if (automatic) {
    t.mock.timers.enable({ apis:["setTimeout"] });
    remainingPct = 10;
    const initial = await run("approve",undefined,scope);
    assert.equal(initial.state,"running");
    assert.match(initial.message,/quota at reserve/);
    assert.equal(agents.size,0);
    remainingPct = 80;
    t.mock.timers.tick(59999);
    assert.equal(agents.size,0);
    t.mock.timers.tick(1);
    for (let n=0; n<1000; n++) {
      await new Promise(resolve => setImmediate(resolve));
      if ((await run("status")).threadId) break;
    }
    for (let i=0; i<2; i++) {
      assert.equal(agents.size,i+1);
      tasks[i].status = "done";
      tasks[i].updatedAt = "2026-12-29T00:00:00Z";
      agents.get(threads[i][0].threadId).status = "closed";
      t.mock.timers.tick(15000);
      for (let n=0; n<1000; n++) {
        await new Promise(resolve => setImmediate(resolve));
        const status = await run("status");
        if (i === 0 ? status.threadId === threads[1][0]?.threadId && !!status.threadId :
            status.state === "complete") break;
      }
    }
    const result = await run("status");
    assert.equal(result.completed,2);
    assert.equal(result.state,"complete");
    assert.equal(agents.size,2);
    return;
  }
  const bad = structuredClone(scope);
  bad.plan.steps[1].provider = "codex-second";
  await assert.rejects(run("approve",undefined,bad));
  const {runId,state} = await run("approve",undefined,scope);
  assert.equal(state,"held");
  assert.equal(agents.size,0);
  await assert.rejects(run("approve",undefined,scope));
  remainingPct = 80;
  const first = await run("resume",runId);
  assert.equal(first.state,"running");
  assert.equal(agents.size,1);
  await run("pause",runId);
  tasks[0].status = "done";
  assert.equal((await run("resume",runId)).completed,0);
  await run("pause",runId);
  agents.get(first.threadId).status = "closed";
  tasks[1].updatedAt = "2026-12-29T00:00:00Z";
  assert.equal((await run("resume",runId)).state,"held");
  assert.equal(agents.size,1);
  tasks[1].updatedAt = task.updatedAt;
  const prior = agents.get(threads[0][0].threadId);
  prior.status = "running";
  assert.equal((await run("resume",runId)).state,"held");
  prior.status = "closed";
  prior.backgroundWork.count = 1;
  assert.equal((await run("resume",runId)).state,"held");
  prior.backgroundWork.count = 0;
  const original = threads[0][0].threadId;
  threads[0][0].threadId = require("node:crypto").randomUUID();
  assert.equal((await run("resume",runId)).state,"held");
  assert.equal(agents.size,1);
  threads[0][0].threadId = original;
  lose = true;
  const review = await run("resume",runId);
  assert.equal(review.state,"held");
  assert.equal(review.completed,1);
  assert.equal(agents.get(review.threadId).labels.role,"reviewer");
  assert.equal((await run("resume",runId)).state,"held");
  assert.equal((await run("stop",runId)).state,"stopped");
  await assert.rejects(run("resume",runId));
  const restarted = session();
  assert.equal((await restarted("status")).state,"idle");
  tasks[0].status = "todo";
  threads[0].length = 0;
  await assert.rejects(restarted("approve",undefined,scope));
  assert.equal(agents.size,2);
});
