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
    (id) => deps[id] ?? require(id),
    { env },
  );
  return exports;
}
const rpc = load("../shared/board.ts");
const { registerBoard } = load("../server/board.ts", {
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
  await invoke(rpc.boardUpdate, { projectId, key, stage: null });
  assert.deepEqual(calls.at(-1), ["update", key, "--stage=none", "--json"]);
  assert.deepEqual(await invoke(rpc.boardComment, { projectId, key, body }), {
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

test("rejects invalid inputs before invoking CLI", async () => {
  const { calls, invoke } = mock();
  for (const bad of ["bad-1", "A2-0", "A2-01", "A2-2 --notify", "A2-1\n"]) {
    await assert.rejects(
      invoke(rpc.boardComment, { projectId, key: bad, body: "x" }),
    );
  }
  await assert.rejects(invoke(rpc.boardUpdate, { projectId, key }));
  await assert.rejects(invoke(rpc.boardList, { projectId, project: "other" }));
  await assert.rejects(
    invoke(rpc.boardComment, { projectId, key, body: "x".repeat(2001) }),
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
      invoke(rpc.boardUpdate, { projectId, key, stage: "QA" }),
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
      invoke(rpc.boardUpdate, { projectId, key, status: "todo" }),
    );
    await assert.rejects(
      invoke(rpc.boardComment, { projectId, key, body: "test" }),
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
    invoke(rpc.boardComment, { projectId, key, body: "Example" }),
  );
  await assert.rejects(
    invoke(rpc.boardUpdate, { projectId, key, status: "done" }),
  );
  assert.ok(
    calls.every((args) => ["project", "list", "show"].includes(args[0])),
  );
});

test("foreign keys and mismatched returned membership fail closed", async () => {
  const { invoke, calls } = mock();
  await assert.rejects(invoke(rpc.boardShow, { projectId, key: "Z-1" }));
  await assert.rejects(
    invoke(rpc.boardUpdate, { projectId, key: "Z-1", stage: null }),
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
      app.invoke(rpc.boardComment, { projectId, key, body: "Example" }),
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
