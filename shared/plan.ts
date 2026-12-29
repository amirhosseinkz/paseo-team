import type { BoardTask, PlanBrief } from "./board";
// Keep the check local. Never pass a rejected draft to an RPC.
export const credentialPatterns = [
  /\x00|-----BEGIN [^-]*PRIVATE KEY-----|:\/\/[^\s/]+@/i,
  /\b(?:bearer\s+|basic\s+[a-z\d+/]{12,}={0,2})/i,
  /\b(?:sk-|gh[pousr]_|github_pat_|glpat-|xox[baprs]-|npm_)\S+|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/i,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/,
  /(?:^|[^a-z0-9])(?:password|passwd|token|secret|api[ _-]?key|authorization|cookie|sessionid)["']?\s*[:=]\s*\S/i,
  /--(?:password|token|api-key)\s+\S/i,
];

// Preserve Git object IDs while flagging common raw key lengths in notes.
export function unsafeNote(text: string) {
  return credentialPatterns.some(pattern => pattern.test(text)) ||
    /\b(?:[a-f0-9]{32}|[a-f0-9]{48}|[a-f0-9]{65,})\b/i.test(text) ||
    /\b[a-f0-9]{64}\b/i.test(text.replace(/\b(?:commit|sha256)\s*[:=]?\s*[a-f0-9]{64}\b/gi, ""));
}

export type Step = {
  id: number;
  title: string;
  boardKey: string;
  practice: string;
  owner: string;
  reviewer: string;
  skills: string;
  acceptance: string;
  after: number[];
  provider: string;
  model: string;
  workspace: string;
  role: string;
};
export type Plan = {
  workspacePractice: string;
  goal: string;
  steps: Step[];
  next: number;
  revision: number;
  confirmed: boolean;
};

export function newStep(id: number): Step {
  return {
    id, boardKey: "", practice: "", title: "", owner: "", reviewer: "", skills: "", acceptance: "",
    after: [], provider: "", model: "", workspace: "", role: "",
  };
}

export function newPlan(): Plan {
  return { goal: "", workspacePractice: "", steps: [newStep(1)], next: 2, revision: 0, confirmed: false };
}

// Reserve dangling references too. Adding a step must never satisfy one.
export function nextStepId(plan: Plan) {
  const reserved = new Set(plan.steps.flatMap(s => [s.id, ...s.after]));
  let id = Number.isSafeInteger(plan.next) && plan.next > 0 ? plan.next : 1;
  while (reserved.has(id)) id = id === Number.MAX_SAFE_INTEGER ? 1 : id + 1;
  return id;
}

function ambiguous(plan: Plan, id: number) {
  return !Number.isSafeInteger(id) || id < 1 || plan.steps.filter(s => s.id === id).length > 1;
}

export function repairStepIds(plan: Plan) {
  if (!plan.steps.some(s => ambiguous(plan, s.id))) return plan;
  const draft = revise(plan, { steps: [...plan.steps] });
  plan.steps.forEach((s, index) => {
    if (!ambiguous(plan, s.id)) return;
    const id = nextStepId(draft);
    draft.steps[index] = { ...s, id };
    draft.next = id + 1;
  });
  return draft;
}

export function reviewPlan(plan: Plan) {
  const errors: string[] = [];
  const ordered: Step[] = [];
  const steps = new Map<number, Step>();
  const values = [plan.goal, plan.workspacePractice, ...plan.steps.flatMap(step => Object.values(step))];
  if (values.some(value => typeof value === "string" && unsafeNote(value)))
    errors.push("Remove possible credentials from the plan.");
  if (!plan.goal.trim()) errors.push("Describe the goal.");
  if (!plan.steps.length) errors.push("Add a step.");
  const linked = new Set<string>();
  for (const step of plan.steps) {
    const label = "Step " + step.id;
    if (!Number.isSafeInteger(step.id) || step.id < 1) errors.push(label + " needs a valid number.");
    if (steps.has(step.id)) errors.push(label + " appears twice.");
    steps.set(step.id, step);
    const key = step.boardKey.trim();
    if (key) {
      if (!/^[A-Z][A-Z0-9]{0,9}-[1-9]\d{0,8}$/.test(key))
        errors.push(label + " needs a valid task key.");
      if (linked.has(key)) errors.push(key + " is linked twice.");
      linked.add(key);
    }
    if (!step.title.trim()) errors.push(label + " needs a title.");
    if (!step.owner.trim()) errors.push(label + " needs an owner.");
    if (!step.acceptance.trim()) errors.push(label + " needs an acceptance check.");
  }
  const done = new Set<number>();
  const visiting = new Set<number>();
  function visit(step: Step) {
    if (done.has(step.id)) return;
    if (visiting.has(step.id)) {
      errors.push("Dependency cycle at step " + step.id + ".");
      return;
    }
    visiting.add(step.id);
    for (const id of step.after) {
      const earlier = steps.get(id);
      if (earlier) visit(earlier);
      else errors.push("Step " + step.id + " depends on missing step " + id + ".");
    }
    visiting.delete(step.id);
    done.add(step.id);
    ordered.push(step);
  }
  plan.steps.forEach(visit);
  return { errors, ordered: errors.length ? [] : ordered };
}

export function revise(plan: Plan, changes: Partial<Pick<Plan, "goal" | "workspacePractice" | "steps" | "next">>): Plan {
  return { ...plan, ...changes, confirmed: false };
}

export function confirmPlan(plan: Plan): Plan {
  if (plan.confirmed || reviewPlan(plan).errors.length) return plan;
  return { ...plan, confirmed: true, revision: plan.revision + 1 };
}

// Resolve only a confirmed, explicitly linked step against this project's board.
export function planForTask(
  plan: Plan, key: string, tasks: BoardTask[],
): { brief?: PlanBrief; step?: Step; error?: string } {
  const step = plan.steps.find(s => s.boardKey.trim() === key);
  if (!step) return {};
  const { ordered, errors } = reviewPlan(plan);
  if (!plan.confirmed || errors.length)
    return { error: "Confirm the edited plan before previewing this step." };
  const needed = new Set(step.after);
  for (const item of [...ordered].reverse())
    if (needed.has(item.id)) item.after.forEach(id => needed.add(id));
  const prerequisites: PlanBrief["prerequisites"] = [];
  for (const item of ordered.filter(item => needed.has(item.id))) {
    const task = tasks.find(t => t.key === item.boardKey.trim());
    if (!task || task.status !== "done")
      return { error: "Step " + item.id + " needs a linked, completed task. Check the plan and refresh Tasks." };
    prerequisites.push({ key: task.key, updatedAt: task.updatedAt });
  }
  return {
    step,
    brief: {
      key, revision: plan.revision, step: step.id, goal: plan.goal.trim(),
      title: step.title.trim(), owner: step.owner.trim(), acceptance: step.acceptance.trim(),
      reviewer: step.reviewer.trim(), skills: step.skills.trim(), practice: step.practice.trim(),
      workspacePractice: plan.workspacePractice.trim(), prerequisites,
    },
  };
}
