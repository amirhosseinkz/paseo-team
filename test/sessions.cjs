const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { compileFunction } = require("node:vm");
const ts = require("typescript");

// Run directly with node --test test/sessions.cjs without emitting a build.
function load(file, dependencies = {}) {
  const filename = require.resolve("../client/" + file);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const exports = {};
  compileFunction(outputText, ["exports", "require"], { filename })(
    exports,
    (id) => dependencies[id] ?? require(id),
  );
  return exports;
}
const activity = load("activity.ts");
const session = {
  hostId: "h",
  workspaceId: "w",
  id: "original",
  background: false,
  provider: "codex",
  status: "running",
  title: "Review dashboard changes",
  lastActivityAt: new Date().toISOString(),
  labels: {},
  message: "private",
  cwd: "/private",
};

function render(t, changes = {}, sessions = [session, session]) {
  const navigation = { openAgent: t.mock.fn() };
  const { Sessions } = load("Sessions.tsx", {
    "./activity": activity,
    react: { useState: () => [0, () => {}], useEffect: () => {} },
    "react-native": { Pressable: "Pressable", Text: "Text", View: "View" },
    "@getpaseo/plugin/client": {
      useAgents({ hosts, where }) {
        assert.deepEqual(hosts, ["h"]);
        return sessions
          .filter(where)
          .map(({ id, hostId }, i) => ({
            kind: "agent",
            hostId,
            id,
            key: String(i),
          }));
      },
      useAgent: () => ({ ...session, ...changes }),
    },
  });
  const tree = Sessions({
    navigation,
    theme: { colors: {} },
    host: { id: "h" },
    workspaceId: "w",
  });
  return {
    navigation,
    tree,
    rows:
      tree.type === "View"
        ? tree.props.children.map((el) => el.type(el.props))
        : [],
  };
}

test("one scoped row opens the original thread", (t) => {
  const { rows, navigation } = render(t);
  assert.equal(rows.length, 1);
  assert.match(
    rows[0].props.accessibilityLabel,
    /Review dashboard changes, Codex · Running/,
  );
  assert.doesNotMatch(JSON.stringify(rows), /private/);
  rows[0].props.onPress();
  assert.deepEqual(navigation.openAgent.mock.calls[0].arguments, [
    { serverId: "h", agentId: "original" },
  ]);
});

test("rejects foreign or hidden sessions at list and detail time", (t) => {
  for (const change of [
    { hostId: "other" },
    { workspaceId: "other" },
    { background: true },
    { status: "closed" },
  ]) {
    assert.equal(
      render(t, {}, [{ ...session, ...change }]).tree.props.children,
      "No sessions",
    );
    assert.deepEqual(render(t, change).rows, [null]);
  }
  assert.deepEqual(render(t, { id: "different" }).rows, [null]);
});

test("unsafe native titles fall back without exposing any part", () => {
  for (const title of [
    null,
    "/Users/me",
    "C:\\private",
    "api-key abc",
    "sk-live-123",
    "Bearer abc",
    "one\ntwo",
  ]) {
    assert.equal(activity.sessionTitle(title, "Session"), "Session");
  }
});
