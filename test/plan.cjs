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

test("linked steps require every prerequisite and reject stale edits", () => {
  const { planForTask } = require("./shared/plan");
  const linked = confirmPlan({ ...plan, steps: plan.steps.map(s =>
    ({ ...s, boardKey: "APP-" + s.id, practice: "Check the fixture" })) });
  const tasks = [1, 2, 3].map(id => ({
    key: "APP-" + id, updatedAt: "2026-01-01T00:00:00Z", status: "done",
  }));
  const result = planForTask(linked, "APP-4", tasks);
  assert.deepEqual(result.brief.prerequisites.map(t => t.key), ["APP-1", "APP-2", "APP-3"]);
  assert.equal(result.brief.practice, "Check the fixture");
  assert.match(planForTask(linked, "APP-4", tasks.slice(1)).error, /Step 1/);
  tasks[0].status = "in_progress";
  assert.match(planForTask(linked, "APP-4", tasks).error, /completed/);
  assert.match(planForTask(revise(linked, {}), "APP-4", tasks).error, /Confirm/);
  assert.deepEqual(planForTask(linked, "APP-5", tasks), {});
  const duplicate = linked.steps.map(s => ({ ...s, boardKey: "APP-1" }));
  assert.match(reviewPlan({ ...linked, steps: duplicate }).errors.join(" "), /linked twice/);
});

test("a credential-like instruction cannot enter a confirmed plan", () => {
  const draft = { ...plan, steps: [{ ...step(1), practice: "password=synthetic" }] };
  assert.match(reviewPlan(draft).errors.join(" "), /credentials/);
  assert.equal(confirmPlan(draft).confirmed, false);
});

test("all six practices retain exact project instructions and never select a provider", () => {
  const { assignment, playbooks } = require("./shared/flow");
  const { planForTask } = require("./shared/plan");
  assert.deepEqual(playbooks.map(book => book.name), ["Discover", "Design", "Build", "Verify", "Launch", "Maintain"]);
  const task = { key: "APP-1", title: "Demo", description: "", status: "todo", updatedAt: "2026-01-01T00:00:00Z" };
  for (const book of playbooks) {
    const confirmed = confirmPlan({ ...newPlan(), goal: "Check", workspacePractice: "Test the mobile layout.",
      steps: [{ ...step(1), boardKey: task.key, practice: book.brief }] });
    const { brief, step: selected } = planForTask(confirmed, task.key, [task]);
    assert.equal(selected.provider, "");
    assert.equal(selected.role, "");
    const { prompt } = assignment(task, "demo", "model", "builder", brief);
    assert.ok(prompt.includes("Selected practice v1 · " + book.brief));
    assert.ok(prompt.includes("Project instructions · Test the mobile layout."));
    assert.ok(prompt.includes("Use one writer per task and checkout"));
    const edited = revise(confirmed, { workspacePractice: "token=synthetic" });
    assert.equal(confirmPlan(edited).confirmed, false);
    assert.equal(planForTask(edited, task.key, [task]).brief, undefined);
  }
});

test("repair preserves details and leaves ambiguous dependencies unresolved", () => {
  const {repairStepIds,nextStepId} = require("./shared/plan");
  const draft = {...plan, next:1, confirmed:true, steps:[step(1), {...step(1), owner:"Other"}, step(3,1,2)]};
  assert.equal(nextStepId(draft),4);
  const fixed = repairStepIds(draft);
  assert.equal(fixed.confirmed,false);
  assert.deepEqual(fixed.steps.map(s => s.id),[4,5,3]);
  assert.equal(fixed.steps[1].owner,"Other");
  assert.equal(reviewPlan(fixed).errors.length,2);
  assert.equal(confirmPlan(fixed).confirmed,false);
  assert.equal(draft.steps[0].id,1);
  assert.equal(repairStepIds(fixed),fixed);
  assert.ok(reviewPlan({...plan,steps:[step(1,1)]}).errors.length);
});
