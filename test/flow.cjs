const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assignment,
  availableProviders,
  filterTasks,
} = require("./shared/flow");

const task = {
  key: "APP-12",
  title: "Dashboard",
  description: "Keyboard navigation",
  status: "todo",
  stage: null,
  updatedAt: "2025-01-01T00:00:00Z",
};

test("only ready host providers with selectable visible models appear", () => {
  const model = { id: "vendor/model", label: "Model" };
  const entry = {
    provider: "custom",
    status: "ready",
    models: [
      model,
      { ...model, id: "hidden" },
      { ...model, id: "blocked", isSelectable: false },
    ],
    shownModels: [model.id, "blocked"],
  };
  assert.deepEqual(
    availableProviders([
      entry,
      { ...entry, enabled: false },
      { ...entry, status: "unavailable" },
      { ...entry, status: "loading" },
      { ...entry, models: [] },
      { ...entry, shownModels: [] },
    ]),
    [{ id: "custom", label: "custom", models: [model] }],
  );
});

test("preview preserves the chosen model and leaves permissions to the host", () => {
  const spec = assignment(task, "custom", "vendor/model");
  assert.deepEqual(spec.config, { provider: "custom/vendor/model" });
  assert.equal(spec.labels.task, task.key);
  assert.ok(spec.prompt.includes(task.description));
  assert.ok(spec.prompt.includes(task.key));
  assert.equal(
    spec.idempotencyKey,
    assignment(task, "other", "small").idempotencyKey,
  );
  assert.notEqual(
    spec.idempotencyKey,
    assignment(
      { ...task, updatedAt: "2025-01-02T00:00:00Z" },
      "custom",
      "vendor/model",
    ).idempotencyKey,
  );
});

test("only ready, versioned tasks and explicit choices can be previewed", () => {
  for (const status of [
    "in_progress",
    "on_hold",
    "done",
    "in_review",
    "canceled",
  ])
    assert.throws(() => assignment({ ...task, status }, "host", "model"));
  for (const patch of [{ key: "invalid" }, { updatedAt: "" }])
    assert.throws(() => assignment({ ...task, ...patch }, "host", "model"));
  assert.throws(() => assignment(task, "", "model"));
  assert.throws(() => assignment(task, "host", " "));
  assert.ok(assignment({ ...task, status: "backlog" }, "host", "model"));
});

test("filters prioritize blockers without reordering the input", () => {
  const all = [task, { ...task, status: "on_hold" }];
  assert.equal(filterTasks(all, "", "keyBOARD")[0].status, "on_hold");
  assert.deepEqual(filterTasks(all, "todo", task.key), [task]);
  assert.equal(all[0].status, "todo");
});

test("role changes the reviewed prompt but cannot create a second launch key", () => {
  const reviewer = assignment(task, "demo", "large", "reviewer");
  assert.equal(reviewer.labels.role, "reviewer");
  assert.match(reviewer.prompt, /Read-only review/);
  assert.equal(
    reviewer.idempotencyKey,
    assignment(task, "demo", "large", "builder").idempotencyKey,
  );
  assert.throws(() => assignment(task, "demo", "large", "unknown"));
});
