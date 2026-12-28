const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { compileFunction } = require("node:vm");

const filename = require.resolve("./client/TaskMap");
const loadMap = compileFunction(
  readFileSync(filename, "utf8"),
  ["exports", "require"],
  { filename },
);
const loaded = {};
let active = null;
function jsx(type, props) {
  return { type, props: props || {} };
}
loadMap(loaded, (id) => {
  if (id === "react") {
    return {
      useMemo: (fn) => fn(),
      useState: (init) => active.useState(init),
      useRef: (init) => active.useRef(init),
      useEffect: (fn) => {
        active.effect = fn;
      },
    };
  }
  if (id === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
  if (id === "react-native") return { Pressable: "Pressable", Text: "Text", View: "View" };
  throw new Error("unexpected import " + id);
});
const { buildTaskMap, TaskMap } = loaded;

function task(key, title, updatedAt, extra = {}) {
  return {
    key,
    title,
    description: "",
    status: "todo",
    stage: null,
    updatedAt,
    ...extra,
  };
}

function visit(node, buttons) {
  if (node == null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach((child) => visit(child, buttons));
    return;
  }
  const { type, props } = node;
  if (typeof type === "function") {
    visit(type(props), buttons);
    return;
  }
  if (type === "Pressable") buttons.push(props);
  visit(props.children, buttons);
}

function render(props) {
  const box = { ready: false, ref: null, effect: null };
  box.useState = (init) => {
    if (!box.ready) {
      box.collapsed = init;
      box.ready = true;
    }
    return [
      box.collapsed,
      (value) => {
        box.collapsed = typeof value === "function" ? value(box.collapsed) : value;
      },
    ];
  };
  box.useRef = (init) => {
    if (!box.ref) box.ref = { current: init };
    return box.ref;
  };
  function draw() {
    active = box;
    box.effect = null;
    const buttons = [];
    visit(TaskMap(props), buttons);
    if (box.effect) box.effect();
    return buttons;
  }
  draw();
  return {
    buttons: () => draw(),
    press(label) {
      const buttons = draw();
      const button = buttons.find((item) => item.accessibilityLabel === label);
      assert.ok(button, label);
      button.onPress();
      return draw();
    },
  };
}

function visitKeys(map, key, seen) {
  assert.equal(seen.has(key), false);
  seen.add(key);
  for (const child of map.nodes.get(key).childKeys) visitKeys(map, child, seen);
}

test("fractional seconds beat the same whole second", () => {
  for (const tasks of [
    [
      task("APP-1", "whole", "2025-01-01T00:00:00Z"),
      task("APP-1", "fraction", "2025-01-01T00:00:00.500Z"),
    ],
    [
      task("APP-1", "fraction", "2025-01-01T00:00:00.500Z"),
      task("APP-1", "whole", "2025-01-01T00:00:00Z"),
    ],
  ]) {
    const map = buildTaskMap(tasks);
    assert.equal(map.nodes.size, 1);
    assert.equal(map.nodes.get("APP-1").task.title, "fraction");
  }
});

test("equal timestamps break ties by key", () => {
  const map = buildTaskMap([
    task("APP-2", "later key", "2025-01-01T00:00:00.000Z"),
    task("APP-1", "earlier key", "2025-01-01T00:00:00Z"),
  ]);
  assert.deepEqual(map.roots, ["APP-1", "APP-2"]);
});

test("cycles stay finite and each task appears once", () => {
  const map = buildTaskMap([
    task("APP-1", "A", "2025-01-01T00:00:00Z", { parentKey: "APP-2" }),
    task("APP-2", "B", "2025-01-01T00:00:00Z", { parentKey: "APP-1" }),
  ]);
  assert.equal(map.nodes.size, 2);
  const seen = new Set();
  for (const root of map.roots) visitKeys(map, root, seen);
  assert.equal(seen.size, 2);
  assert.equal([...map.nodes.values()].filter((node) => node.note === "cycle").length, 1);
});

test("a chain of 100 keeps one root and one node per key", () => {
  const tasks = [];
  for (let i = 1; i <= 100; i++) {
    tasks.push(
      task("APP-" + i, "Step " + i, "2025-01-01T00:00:00Z", i > 1 ? { parentKey: "APP-" + (i - 1) } : {}),
    );
  }
  const map = buildTaskMap(tasks);
  assert.deepEqual(map.roots, ["APP-1"]);
  assert.equal(map.nodes.size, 100);
  const seen = new Set();
  let cursor = "APP-1";
  let depth = 0;
  while (cursor) {
    assert.equal(seen.has(cursor), false);
    seen.add(cursor);
    const children = map.nodes.get(cursor).childKeys;
    assert.ok(children.length <= 1);
    cursor = children[0];
    depth += 1;
  }
  assert.equal(depth, 100);
});

test("missing parents and self links become roots", () => {
  const map = buildTaskMap([
    task("APP-2", "child", "2025-01-02T00:00:00Z", { parentKey: "APP-9" }),
    task("APP-3", "self", "2025-01-01T00:00:00Z", { parentKey: "APP-3" }),
    task("APP-1", "parent", "2025-01-03T00:00:00Z"),
    task("APP-4", "linked", "2025-01-01T00:00:00Z", { parentKey: "APP-1" }),
  ]);
  assert.deepEqual(map.roots, ["APP-1", "APP-2", "APP-3"]);
  assert.equal(map.nodes.get("APP-2").note, "missing");
  assert.equal(map.nodes.get("APP-3").note, "self");
  assert.deepEqual(map.nodes.get("APP-1").childKeys, ["APP-4"]);
});

test("each task has an accessible name and branches report expanded", () => {
  const opened = [];
  const view = render({
    tasks: [
      task("APP-1", "Parent", "2025-01-02T00:00:00Z"),
      task("APP-2", "Child", "2025-01-01T00:00:00.500Z", {
        parentKey: "APP-1",
        status: "done",
      }),
    ],
    open: (key) => opened.push(key),
    disabled: true,
  });
  let buttons = view.buttons();
  const expand = buttons.find((item) => item.accessibilityLabel === "Expand APP-1");
  const parent = buttons.find((item) => item.accessibilityLabel === "Open APP-1, Parent, Ready");
  assert.ok(expand);
  assert.equal(expand.accessibilityState.expanded, false);
  assert.equal(expand.accessibilityState.disabled, false);
  assert.ok(parent);
  assert.equal(parent.accessibilityState.disabled, true);
  assert.equal(
    buttons.some((item) => item.accessibilityLabel === "Open APP-2, Child, Done"),
    false,
  );
  buttons = view.press("Expand APP-1");
  const collapse = buttons.find((item) => item.accessibilityLabel === "Collapse APP-1");
  const child = buttons.find((item) => item.accessibilityLabel === "Open APP-2, Child, Done");
  assert.equal(collapse.accessibilityState.expanded, true);
  assert.equal(child.accessibilityState.disabled, true);
  assert.equal(opened.length, 0);
  buttons = view.press("Collapse APP-1");
  assert.equal(
    buttons.find((item) => item.accessibilityLabel === "Expand APP-1").accessibilityState.expanded,
    false,
  );
  assert.equal(
    buttons.some((item) => item.accessibilityLabel === "Open APP-2, Child, Done"),
    false,
  );
});
