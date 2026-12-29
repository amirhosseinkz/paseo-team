export type Step = {
  id: number;
  title: string;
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
  goal: string;
  steps: Step[];
  next: number;
  revision: number;
  confirmed: boolean;
};

export function newStep(id: number): Step {
  return {
    id, title: "", owner: "", reviewer: "", skills: "", acceptance: "",
    after: [], provider: "", model: "", workspace: "", role: "",
  };
}

export function newPlan(): Plan {
  return { goal: "", steps: [newStep(1)], next: 2, revision: 0, confirmed: false };
}

export function reviewPlan(plan: Plan) {
  const errors: string[] = [];
  const ordered: Step[] = [];
  const steps = new Map<number, Step>();
  if (!plan.goal.trim()) errors.push("Describe the goal.");
  if (!plan.steps.length) errors.push("Add a step.");
  for (const step of plan.steps) {
    const label = "Step " + step.id;
    if (steps.has(step.id)) errors.push(label + " appears twice.");
    steps.set(step.id, step);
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

export function revise(plan: Plan, changes: Partial<Pick<Plan, "goal" | "steps" | "next">>): Plan {
  return { ...plan, ...changes, confirmed: false };
}

export function confirmPlan(plan: Plan): Plan {
  if (plan.confirmed || reviewPlan(plan).errors.length) return plan;
  return { ...plan, confirmed: true, revision: plan.revision + 1 };
}
