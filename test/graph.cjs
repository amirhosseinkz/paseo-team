const test = require("node:test");
const assert = require("node:assert/strict");
const { buildTaskMap } = require("./shared/taskMap");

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
