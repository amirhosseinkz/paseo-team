const test = require("node:test");
const assert = require("node:assert/strict");
const { newPlan, newStep, reviewPlan, confirmPlan, revise } = require("./shared/plan");
function step(id, ...after) {
  return { ...newStep(id), title: "Work " + id, owner: "Builder", acceptance: "Tests pass", after };
}
const plan = { ...newPlan(), goal: "Ship", next: 5, steps: [step(4, 2, 3), step(1), step(2, 1), step(3, 1)] };

test("a shared prerequisite appears once before both branches", () => {
  assert.deepEqual(reviewPlan(plan).ordered.map(s => s.id), [1, 2, 3, 4]);
  const confirmed = confirmPlan(plan);
  assert.equal(confirmed.revision, 1);
  assert.equal(confirmPlan(confirmed), confirmed);
  const edit = revise(confirmed, { goal: "Second draft" });
  assert.equal(edit.confirmed, false);
  assert.equal(confirmPlan(edit).revision, 2);
});

test("incomplete or cyclic plans never produce an executable order", () => {
  for (const [steps, reason] of [
    [[step(1, 1)], /cycle/], [[step(1, 2), step(2, 1)], /cycle/],
    [[step(1), step(1)], /twice/], [[step(2, 1)], /missing/],
    [[{ ...step(1), owner: " " }], /owner/],
    [[{ ...step(1), acceptance: "" }], /acceptance/], [[], /Add a step/],
  ]) {
    const draft = { ...plan, steps };
    assert.match(reviewPlan(draft).errors.join(" "), reason);
    assert.deepEqual(reviewPlan(draft).ordered, []);
    assert.equal(confirmPlan(draft).confirmed, false);
  }
});
