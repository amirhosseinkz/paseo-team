// Explicit opt-in. Run from the checkout with a board prefix and two approved
// task keys attached to distinct workspaces. Emit no task content or IDs.
const { execFileSync } = require("node:child_process");
const { realpathSync } = require("node:fs");
const assert = require("node:assert/strict");
const invoke = (tool, ...args) => JSON.parse(execFileSync(tool, [...args, "--json"], {
  encoding: "utf8", timeout: 15000, stdio: ["ignore", "pipe", "ignore"],
}));
async function verify() {
  const [prefix, ...keys] = process.argv.slice(2);
  const reconnect = process.env.TEAM_RECONNECT === "1";
  const targets = [];
  assert.ok(/^[A-Z][A-Z0-9]{0,9}$/.test(prefix) && keys.length === 2 &&
    new Set(keys).size === 2 && keys.every(k => new RegExp("^"+prefix+"-[1-9][0-9]*$").test(k)));
  const workspaces = invoke("paseo", "workspace", "ls");
  const records = keys.map(k => invoke("paseo-tasks", "show", k));
  const projectId = records[0].project.linkedBbProjectId;
  assert.ok(projectId && records.every(r => r.project.linkedBbProjectId === projectId));
  const ts = require("typescript");
  require.extensions[".ts"] = (module, filename) => {
    const source = require("node:fs").readFileSync(filename, "utf8");
    const {outputText} = ts.transpileModule(source, { compilerOptions: {
      target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
    } });
    module._compile(outputText, filename);
  };
  const { registerBoard } = require("../server/board.ts");
  const rpc = require("../shared/board.ts");
  const handlers = new Map();
  const cleanup = registerBoard({handle: (method, fn) => handlers.set(method.name, fn)});
  try {
    const list = await handlers.get(rpc.boardList.name)({projectId});
    assert.ok(list.prefix === prefix);
    const paths = new Set(), sessions = new Set();
    for (const [i, key] of keys.entries()) {
      const record = records[i];
      const detail = await handlers.get(rpc.boardShow.name)({projectId,key});
      assert.ok(detail.task.key === key && record.task.key === key &&
        detail.task.updatedAt === record.task.updatedAt && !detail.pending);
      assert.ok(record.taskThreads.length === 1 && detail.threads.length === 1);
      const link = record.taskThreads[0];
      assert.ok(link.taskId === record.task.id && detail.threads[0] === link.threadId);
      const workspace = workspaces.find(w => w.workspaceId === link.workspaceId);
      assert.ok(workspace && !workspace.background);
      const session = invoke("paseo", "agent", "inspect", link.threadId);
      assert.ok(session.Id === link.threadId && realpathSync(session.Cwd) === realpathSync(workspace.cwd));
      targets.push({workspaceId: link.workspaceId, directory: workspace.cwd, threadId: link.threadId, key});
      paths.add(realpathSync(workspace.cwd));
      sessions.add(session.Id);
    }
    assert.equal(sessions.size, 2);
    if (reconnect) {
      assert.equal(paths.size, 1);
      assert.equal(targets[0].workspaceId, targets[1].workspaceId);
      const { createPaseoClient } = require("@getpaseo/client");
      const { workspaceId, directory } = targets[0];
      const target = { projectId, workspaceId, directory };
      // Only disconnect this disposable client. Never stop the daemon or any worker.
      for (let pass = 0; pass < 2; pass++) {
        const paseo = createPaseoClient({url:"ws://127.0.0.1:6767/ws",connectTimeoutMs:5000});
        const read = (method, input) => handlers.get(method.name)(input, {paseo});
        try {
          await paseo.connect();
          const state = await read(rpc.checkoutStatus, target);
          assert.equal(state.state, "reserved");
          assert.equal(state.owner?.key, targets[1].key);
          for (const {threadId, key} of targets) {
            const link = {projectId, workspaceId, threadId};
            await read(rpc.sessionMetrics, link);
            await assert.rejects(read(rpc.sessionMetrics, {...link,projectId:"wrong-project"}));
            const detail = await read(rpc.boardShow, {projectId,key});
            assert.deepEqual(detail.threads, [threadId]);
            assert.ok(!detail.pending);
          }
        } finally { await paseo.close(); }
        assert.equal((await read(rpc.checkoutStatus, target)).state, "unknown");
      }
      console.log("Live reconnect passed. Both links stable, foreign scope rejected, offline state unknown and checkout reserved.");
      return;
    }
    assert.equal(paths.size, 2);
    console.log("Live read passed. Two distinct checkouts, exact session links and current task revisions. No pending delivery.");
  } finally { cleanup(); }
}
verify().catch(e => {
  console.error("Live read incomplete. Recheck the selected links and host.", e.stack?.split("\n").find(s => s.includes("live-read.cjs:"))?.match(/:\d+:\d+/)?.[0] || "");
  process.exitCode = 1;
});
