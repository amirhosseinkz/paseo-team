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
  if (id === "../shared/taskMap") return require("./shared/taskMap");
  if (id === "./visual") return require("./client/visual");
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
const { TaskMap } = loaded;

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
