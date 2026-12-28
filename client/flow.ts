import type { BoardTask, BoardStatus } from "../shared/board";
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

export function assignment(task: BoardTask, provider: string, model: string) {
  if (
    !/^[A-Z][A-Z0-9]{0,9}-[1-9]\d{0,8}$/.test(task.key) ||
    !["todo", "backlog"].includes(task.status) ||
    !Number.isFinite(Date.parse(task.updatedAt)) ||
    !provider.trim() ||
    provider.includes("/") ||
    !model.trim()
  ) {
    throw Error("Assignment is incomplete or no longer ready.");
  }
  return {
    config: { provider: provider + "/" + model },
    title: task.key + " · " + task.title.slice(0, 80),
    labels: { task: task.key },
    idempotencyKey: "team-" + task.key + "-" + Date.parse(task.updatedAt),
    prompt: [
      "Work on " +
        task.key +
        " in this workspace. Check the latest task and existing sessions before starting. Stop if another writer is active or delivery is uncertain.",
      "Follow project instructions and stay within the task scope. Do not publish or change permissions.",
      task.title,
      task.description,
      "Record evidence and next steps on the task. Move it to review when ready.",
    ].join("\n\n"),
  };
}
