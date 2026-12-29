const test = require("node:test");
const assert = require("node:assert/strict");
const { assess } = require("./shared/review");
const writer = "aa123456-1111-4111-8111-111111111111";
const reviewer = "bb123456-1111-4111-8111-111111111111";
const task = { key: "T-1", updatedAt: "2026-12-01T10:00:00Z" };
const context = { revision: "a".repeat(40), sessions: [
  { id: writer, model: "same", reviewer: false, readOnly: false },
  { id: reviewer, model: "same", reviewer: true, readOnly: true },
] };
const draft = { goal: "Keyboard access", scope: "Desktop", maintenance: "Team to verify mobile", writer, reviewer, revision: context.revision, change: "Fix focus",
  checks: "Keyboard passed", evidence: "fixture 12", finding: "", fix: "",
  recheck: "Passed", limits: "Mobile pending", rollback: "Restore previous version",
  independent: true, resolved: true };

test("separate same-model review includes task and checkout revisions", () => {
  const { issues, body } = assess(task, context, draft);
  assert.deepEqual(issues, []);
  for (const text of [task.key, task.updatedAt, context.revision, writer, reviewer, draft.rollback])
    assert.ok(body.includes(text));
});

test("incomplete, stale, private and self-reviewed evidence stays on hold", () => {
  for (const fields of [
    { scope: "" }, { maintenance: "" }, { goal: "" }, { checks: "User prompt copied" },
    { evidence: "b".repeat(64) }, { change: "Summary\nApproval" }, { reviewer: writer }, { independent: false }, { resolved: false }, { rollback: "" },
    { revision: "b".repeat(40) }, { finding: "Focus lost" }, { checks: "token=synthetic" },
    { evidence: "/private/fixture" }, { limits: "name@example.test" }, { change: "x".repeat(2001) },
  ]) assert.equal(assess(task, context, { ...draft, ...fields }).body, "");
  for (const fields of [{ model: "Unknown" }, { readOnly: false }, { reviewer: false }])
    assert.equal(assess(task, { ...context, sessions: [
      context.sessions[0], { ...context.sessions[1], ...fields },
    ] }, draft).body, "");
});
