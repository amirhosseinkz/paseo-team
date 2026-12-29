// Runs as a child inside the rehearsal with a temporary HOME and no real bridge.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { createRequire } = require("node:module");
const load = createRequire(path.resolve("package.json"));
const ts = load("typescript");
require.extensions[".ts"] = (mod, filename) => {
  const compiled = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  mod._compile(compiled.outputText, filename);
};
const rpc = load("./shared/board.ts");
const { registerBoard } = load("./server/board.ts");
const root = process.argv[2];
assert.ok(root && process.env.HOME === path.join(root, "home"));
const state = path.join(root, "synthetic-state");
const directory = path.join(root, "workspace");
const workspaceId = "fixture", projectId = "project", key = "TEST-1";
const task = { key, id: "fixture-task", projectId: "board", title: "Test",
  description: "", stage: null, status: "todo", updatedAt: "2026-01-01T00:00:00Z" };
const project = { id: task.projectId, linkedBbProjectId: projectId, prefix: "TEST",
  stages: [], autoStartPresetId: null };
const threadId = "ae93a0b0-32e8-42f7-9534-0354fe94719d";
const receipt = crypto.createHash("sha256").update(task.id).digest("hex");
if (process.argv[3] === "baseline") {
  fs.mkdirSync(directory);
  fs.mkdirSync(path.join(directory, ".git"));
  fs.mkdirSync(state);
}
const identity = fs.statSync(directory, { bigint: true });
const files = {
  [receipt]: threadId,
  ["writer-" + identity.dev + "-" + identity.ino]: JSON.stringify({
    threadId, workspaceId, projectId, key, taskId: task.id, role: "builder", revision: task.updatedAt,
  }),
  [receipt + ".transfer"]: "a".repeat(64),
  [receipt + ".decision"]: "b".repeat(64),
};
if (process.argv[3] === "baseline")
  for (const [name, value] of Object.entries(files))
    fs.writeFileSync(path.join(state, name), value, { flag: "wx", mode: 0o600 });
function verifyFiles() {
  assert.deepEqual(fs.readdirSync(state).sort(), Object.keys(files).sort());
  for (const [name, value] of Object.entries(files))
    assert.equal(fs.readFileSync(path.join(state, name), "utf8"), value);
}
const handlers = new Map();
let writes = 0;
registerBoard({ handle: (rpc, handler) => handlers.set(rpc, handler) }, async ([cmd]) => {
  if (cmd === "project") return { projects: [project] };
  if (cmd === "show") return { task, comments: [], taskThreads: [] };
  writes++;
  throw Error("Unexpected board write");
}, state);
async function verify() {
  verifyFiles();
  if (!rpc.startAssignment) {
    assert.notEqual(process.argv[3], "upgrade");
    console.log("Legacy baseline lacks the assignment API. Receipt files preserved only.");
    return;
  }
  const target = { projectId, workspaceId, directory };
  const host = { paseo: { workspaces: { ref: () => ({
    directory, current: () => ({ id: workspaceId, projectId }), refresh: async () => {},
    agents: { create: async () => { writes++; throw Error("Unexpected start"); } },
  }) } } };
  const shown = await handlers.get(rpc.boardShow)({ projectId, key }, host);
  assert.equal(shown.pending, threadId);
  const claim = await handlers.get(rpc.checkoutStatus)(target, host);
  assert.equal(claim.owner.reason, "delivery");
  const spec = load("./shared/flow.ts").assignment(task, "demo", "model", "builder");
  await assert.rejects(handlers.get(rpc.startAssignment)({
    ...target, task, role: "builder", provider: "demo", model: "model", preview: spec.prompt,
  }, host));
  assert.equal(writes, 0);
  verifyFiles();
  console.log("Pending delivery visible, checkout reserved, no writes or starts. Receipt bytes preserved.");
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
