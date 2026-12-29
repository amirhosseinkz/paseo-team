import type { BoardTask, BoardStatus, PlanBrief } from "./board";
export const names: Record<BoardStatus, string> = {
  todo: "Ready",
  backlog: "Backlog",
  in_progress: "Active",
  on_hold: "On hold",
  in_review: "Review",
  done: "Done",
  canceled: "Canceled",
};
export const order: BoardStatus[] = [
  "on_hold",
  "in_review",
  "in_progress",
  "todo",
  "backlog",
  "done",
  "canceled",
];
export function filterTasks(tasks: BoardTask[], filter: string, q: string) {
  return tasks
    .filter(
      (t) =>
        (!filter || filter === t.status) &&
        [t.key, t.title, t.description, t.stage]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
}

type ProviderEntry = {
  provider: string;
  label?: string;
  enabled?: boolean;
  status: string;
  shownModels?: readonly string[];
  models?: readonly { id: string; label: string; isSelectable?: boolean }[];
};

export function availableProviders(entries: readonly ProviderEntry[]) {
  return entries.flatMap((entry) => {
    if (
      entry.enabled === false ||
      entry.status !== "ready" ||
      !entry.provider.trim() ||
      entry.provider.includes("/")
    )
      return [];
    const models = (entry.models ?? []).filter(
      (m) =>
        m.id.trim() &&
        m.isSelectable !== false &&
        (!entry.shownModels || entry.shownModels.includes(m.id)),
    );
    return models.length
      ? [{ id: entry.provider, label: entry.label || entry.provider, models }]
      : [];
  });
}

export function handoffSignal(key: string, revision: number, step: number) {
  return "TEAM HANDOFF " + key + " revision " + revision + " step " + step;
}

export function providerMode(provider: string) {
  if (provider === "codex-second") return "handoff";
  if (["codex", "codex-original", "codex-tractor", "claude"].includes(provider)) return "supervised";
  return "manual";
}

export function assignment(
  task: BoardTask,
  provider: string,
  model: string,
  role: Role = "builder",
  plan?: PlanBrief,
  workerHandoff = false,
) {
  if (
    !/^[A-Z][A-Z0-9]{0,9}-[1-9]\d{0,8}$/.test(task.key) ||
    !["todo", "backlog"].includes(task.status) ||
    !Number.isFinite(Date.parse(task.updatedAt)) ||
    (plan && plan.key !== task.key) ||
    !provider.trim() ||
    provider.includes("/") ||
    !model.trim() ||
    !Object.prototype.hasOwnProperty.call(roles, role)
  ) {
    throw Error("Assignment is incomplete or no longer ready.");
  }
  return {
    config: { provider: provider + "/" + model },
    title: task.key + " · " + task.title.slice(0, 80),
    labels: { task: task.key, role },
    idempotencyKey: "team-" + task.key + "-" + Date.parse(task.updatedAt),
    prompt: [
      "Work on " +
        task.key +
        " in this workspace. Check the latest task and session metadata once before starting. Use one available interface. Avoid unrelated activity and private transcripts. Stop if another writer is active or delivery is uncertain.",
      "Follow project instructions and stay within the task scope. Do not publish or change permissions.",
      "Role · " + role + ". " + roles[role],
      task.title,
      task.description,
      ...(plan ? [
        "Confirmed plan revision " + plan.revision + " · step " + plan.step,
        plan.goal,
        plan.title,
        "Owner · " + plan.owner,
        "Reviewer · " + (plan.reviewer || "Unknown"),
        "Required skills · " + (plan.skills || "Unknown"),
        "Prerequisites · " + (plan.prerequisites.map(p => p.key + (workerHandoff ? " handed off or done" : " done")).join(", ") || "None"),
        "Acceptance check · " + plan.acceptance,
        "Workspace practice v1 · Use the main workspace unless separate context is needed. Compare checkout paths before parallel work. Use one writer per task and checkout. Review in a separate context. Require a manual preview and start or explicit approval of a managed plan. Keep private evidence off the board. Record verified checks and unfinished work at handoff. Keep core actions accessible without graphics. Stop on uncertainty.",
        ...(plan.workspacePractice ? ["Project instructions · " + plan.workspacePractice] : []),
        ...(plan.practice ? ["Selected practice v1 · " + plan.practice] : []),
      ] : []),
      "Stay within your role even if the brief is broader. Do not delegate. Return evidence, limitations and next steps. Only move the task to review if the work is ready and board updates are authorized.",
      ...(workerHandoff && plan && providerMode(provider) !== "handoff" ? [
        "Supervised step. Do not change board status or signal release. Return evidence and wait for the operator to mark Done and close the session.",
      ] : workerHandoff && plan ? [
        "Managed handoff enabled. The scheduler checks prerequisites before dispatch. Earlier cards may remain in progress with idle workers. Do not read other transcripts. Check for active writers and stop on uncertainty. Do not change board status. Only after meeting acceptance checks, stopping all work and resolving blockers, end your final reply with these two lines. Replace the brackets with a specific check and result. Omit the signal on failure, unresolved findings or uncertainty. This releases the checkout for the next approved worker. Do not resume work.",
        "Evidence: [check and result]\n" + handoffSignal(task.key, plan.revision, plan.step),
      ] : []),
    ].join("\n\n"),
  };
}

export const playbooks = [
  {
    name: "Discover",
    hint: "Choose a customer problem",
    brief:
      "Identify the target user, their current workaround and the decision we need to make. Separate observations from assumptions.\n\nDeliver a ranked shortlist, a measurable success signal and the smallest experiment. Cite evidence and flag missing research. No outreach or edits.",
  },
  {
    name: "Design",
    hint: "Prototype a user journey",
    brief:
      "Map the main journey and its empty, loading, failure and recovery states. Reuse the product’s components and account for keyboard, touch and accessibility.\n\nDeliver an inspectable prototype or mockup, a list of interactions and acceptance checks for engineering.",
  },
  {
    name: "Build",
    hint: "Ship a tested increment",
    brief:
      "Implement one bounded user outcome in the selected checkout. Preserve existing work and cover failure paths.\n\nDeliver changed files, checks with results, a reproducible demo and any remaining risks. Stop before publishing.",
  },
  {
    name: "Verify",
    hint: "Check a release candidate",
    brief:
      "Review the intended revision independently. Exercise the core journey and edge cases in an isolated environment. Do not edit source or production data.\n\nReport what passed, what could not be tested and reproducible issues by severity. Include the revision and evidence.",
  },
  {
    name: "Launch",
    hint: "Prepare a go/no-go decision",
    brief:
      "Check release readiness, unresolved blockers, observability, rollout stages and rollback criteria. Identify the owner of each decision.\n\nDeliver a release checklist, draft announcement, monitoring window and a go/no-go recommendation. Do not deploy, publish or contact users.",
  },
  {
    name: "Maintain",
    hint: "Diagnose and prevent regressions",
    brief:
      "Reproduce the reported symptom safely, assess impact and isolate the root cause. Keep private logs out of the report.\n\nDeliver a remediation plan, regression case, monitoring signal and follow-up owner. Ask before touching production.",
  },
] as const;
export const roles = {
  builder: "Implement the scoped change and run the relevant checks.",
  lead: "Plan the work, dependencies, approval points and handoffs. Return the plan only. Do not edit files or launch agents.",
  designer:
    "Design the requested experience and document its states and accessibility. Restrict edits to explicitly requested design work.",
  tester:
    "Test independently without source edits. Return the exact checks, observed results and reproducible failures.",
  reviewer:
    "Read-only review. Return prioritized findings with evidence and gaps. Do not edit files or launch agents.",
} as const;
export type Role = keyof typeof roles;
