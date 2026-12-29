const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { compileFunction } = require("node:vm");

// Use the compiled component, real JSX runtime and real activity projection.
// Inject dependencies only into this module, without patching Node's loader.
const filename = require.resolve("./client/ActivityPanel");
const loadPanel = compileFunction(
  readFileSync(filename, "utf8"),
  ["exports", "require", "Date", "setInterval", "clearInterval"],
  { filename },
);
const start = Date.parse("2026-12-28T10:00:00Z");
const session = {
  hostId: "local",
  workspaceId: "kit",
  id: "original",
  background: false,
  provider: "codex",
  labels: { role: "builder", task: "APP-12" },
  status: "running",
  parentAgentId: null,
  attentionReason: null,
  lastActivityAt: new Date(start).toISOString(),
};

function mount(t) {
  const panel = {
    host: { id: "local" },
    workspaceId: "kit",
    theme: { colors: {} },
    navigation: { openAgent: t.mock.fn() },
  };
  const data = {
    hosts: [{ serverId: "local", status: "online" }],
    sessions: [{ ...session }],
    panel,
    now: start,
    timers: new Map(),
  };
  const sdk = {
    useHosts: () => data.hosts,
    useAgents({ hosts, where }) {
      assert.deepEqual(hosts, ["local"]);
      return data.sessions.filter(where).map((s, i) => ({
        kind: "agent",
        id: s.id,
        key: "ref-" + i,
      }));
    },
    // A session can change workspace between list and detail reads.
    useAgent: t.mock.fn(
      (ref) => data.detail ?? data.sessions.find((s) => s.id === ref.id),
    ),
  };
  data.lookup = sdk.useAgent;
  // ActivityPanel owns one clock state and one mount-only effect.
  let clock,
    cleanup,
    effect,
    mounted = true;
  const hooks = {
    useState(init) {
      if (clock === undefined) clock = init();
      return [
        clock,
        (value) => {
          clock = value;
        },
      ];
    },
    useEffect(fn, deps) {
      assert.deepEqual(deps, []);
      if (!cleanup) effect = fn;
    },
  };
  const native = {
    View: "View",
    Text: "Text",
    ScrollView: "ScrollView",
    Pressable: "Pressable",
  };
  const modules = {
    react: hooks,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": native,
    "@getpaseo/plugin/client": sdk,
    "./activity": require("./client/activity"),
    "./visual": require("./client/visual"),
  };
  const component = {};
  loadPanel(
    component,
    (name) => {
      assert.ok(Object.hasOwn(modules, name), "Unexpected panel dependency");
      return modules[name];
    },
    { now: () => data.now },
    (fn, delay) => {
      assert.equal(delay, 5000);
      const id = Symbol();
      data.timers.set(id, fn);
      return id;
    },
    (id) => assert.ok(data.timers.delete(id)),
  );

  function visit(node) {
    if (node == null || typeof node === "boolean") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const { type, props } = node;
    if (typeof type === "function") return visit(type(props));
    if (type === "Text") data.lines.push([props.children].flat().join(""));
    else {
      if (type === "Pressable") data.buttons.push(props);
      visit(props.children);
    }
  }
  data.render = () => {
    assert.ok(mounted);
    data.lines = [];
    data.buttons = [];
    visit(component.ActivityPanel(panel));
    if (effect) {
      cleanup = effect();
      effect = null;
    }
  };
  data.unmount = () => {
    if (!mounted) return;
    mounted = false;
    cleanup();
    assert.equal(data.timers.size, 0);
  };
  t.after(data.unmount);
  return data;
}

test("panel collapses duplicate IDs across different reference keys and keeps distinct workers", (t) => {
  const app = mount(t);
  app.sessions.push(
    { ...session },
    { ...session, id: "second", provider: "claude" },
  );
  app.render();
  assert.deepEqual(
    app.lines.filter((line) => line.endsWith(" · builder")),
    ["Codex · builder", "Claude · builder"],
  );
  assert.equal(app.lines.filter((line) => line === "C").length, 2);
  assert.equal(app.buttons.length, 2);
  assert.equal(app.lookup.mock.callCount(), 2);
});

test("host and workspace boundaries apply at list and detail time", (t) => {
  const app = mount(t);
  app.sessions = [
    { ...session, workspaceId: "other" },
    { ...session, hostId: "remote" },
    { ...session, background: true },
    { ...session, status: "closed" },
  ];
  app.render();
  assert.deepEqual(app.lines, ["Workspace activity", "No visible sessions"]);
  assert.equal(app.lookup.mock.callCount(), 0);
  app.sessions = [session];
  for (const change of [{ workspaceId: "other" }, { hostId: "remote" }]) {
    app.detail = { ...session, ...change };
    app.render();
    assert.equal(app.lines.length, 2);
    assert.equal(app.buttons.length, 0);
  }
});

test("offline host hides previously visible rows even with another host online", (t) => {
  const app = mount(t);
  app.render();
  assert.ok(app.lines.includes("APP-12"));
  app.hosts = [
    { serverId: "local", status: "offline" },
    { serverId: "remote", status: "online" },
  ];
  app.render();
  assert.deepEqual(app.lines, ["Workspace activity", "Host offline"]);
  assert.equal(app.buttons.length, 0);
  assert.equal(app.lookup.mock.callCount(), 1);
});

test("same worker transitions from running to idle with a reason and handles missing time", (t) => {
  const app = mount(t);
  app.render();
  assert.ok(app.lines.includes("running · Last activity 0s"));
  app.sessions[0] = { ...session, status: "idle", attentionReason: "finished" };
  app.render();
  assert.ok(app.lines.includes("idle · Last activity 0s"));
  assert.ok(app.lines.includes("Turn finished"));
  assert.equal(app.buttons.length, 1);
  app.sessions[0].lastActivityAt = null;
  app.render();
  assert.ok(app.lines.includes("unknown · Last activity Time unknown"));
  assert.ok(app.lines.includes("Activity time unavailable"));
  assert.ok(!app.lines.includes("Turn finished"));
});

test("only an explicit press opens the original thread on the panel host", (t) => {
  const app = mount(t);
  const open = app.panel.navigation.openAgent;
  app.render();
  assert.equal(open.mock.callCount(), 0);
  assert.equal(app.buttons.length, 1);
  assert.equal(app.buttons[0].accessibilityRole, "button");
  assert.ok(app.lines.includes("Open original thread ↗"));
  app.buttons[0].onPress();
  assert.deepEqual(
    open.mock.calls.map((call) => call.arguments),
    [[{ agentId: "original", serverId: "local" }]],
  );
  delete app.panel.navigation;
  app.render();
  assert.equal(app.buttons.length, 0);
});

test("one clock advances to stale at five minutes and is cleared on unmount", (t) => {
  const app = mount(t);
  app.render();
  for (let seconds = 5; seconds <= 300; seconds += 5) {
    assert.equal(app.timers.size, 1);
    app.now = start + seconds * 1000;
    for (const tick of app.timers.values()) tick();
    app.render();
    if (seconds === 295)
      assert.ok(app.lines.includes("running · Last activity 4m"));
  }
  assert.ok(app.lines.includes("unknown · Last activity 5m"));
  assert.ok(app.lines.includes("Stale activity"));
  app.unmount();
  assert.equal(app.timers.size, 0);
});
