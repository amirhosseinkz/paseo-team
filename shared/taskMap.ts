import type { BoardTask } from "./board";

type Note = "" | "missing" | "self" | "cycle";
type MapNode = { task: BoardTask; childKeys: string[]; note: Note };
export type TaskMapModel = { roots: string[]; nodes: Map<string, MapNode> };

function time(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function newer(a: BoardTask, b: BoardTask) {
  const delta = time(b.updatedAt) - time(a.updatedAt);
  return delta || a.key.localeCompare(b.key);
}

/** One node per key. Drops edges that miss, self-link, or cycle. */
export function buildTaskMap(tasks: readonly BoardTask[]): TaskMapModel {
  const ordered = [...tasks].sort(newer);
  const kept = new Map<string, BoardTask>();
  for (const task of ordered) if (!kept.has(task.key)) kept.set(task.key, task);
  const parentOf = new Map<string, string>();
  const note = new Map<string, Note>();
  const kids = new Map<string, string[]>();
  for (const task of kept.values()) {
    const parent = task.parentKey;
    if (!parent) continue;
    if (parent === task.key) {
      note.set(task.key, "self");
      continue;
    }
    if (!kept.has(parent)) {
      note.set(task.key, "missing");
      continue;
    }
    let cursor = parent;
    let cycle = false;
    const guard = new Set<string>();
    while (cursor) {
      if (cursor === task.key || guard.has(cursor)) {
        cycle = true;
        break;
      }
      guard.add(cursor);
      cursor = parentOf.get(cursor) ?? "";
    }
    if (cycle) {
      note.set(task.key, "cycle");
      continue;
    }
    parentOf.set(task.key, parent);
    const list = kids.get(parent) ?? [];
    list.push(task.key);
    kids.set(parent, list);
  }
  const nodes = new Map<string, MapNode>();
  for (const task of kept.values()) {
    const childKeys = (kids.get(task.key) ?? [])
      .map((key) => kept.get(key)!)
      .sort(newer)
      .map((child) => child.key);
    nodes.set(task.key, { task, childKeys, note: note.get(task.key) ?? "" });
  }
  const roots = [...kept.values()]
    .filter((task) => !parentOf.has(task.key))
    .sort(newer)
    .map((task) => task.key);
  return { roots, nodes };
}

export function progress(
  key: string,
  nodes: Map<string, MapNode>,
  guard = new Set<string>(),
): { done: number; total: number } {
  if (guard.has(key)) return { done: 0, total: 0 };
  guard.add(key);
  const node = nodes.get(key);
  if (!node) return { done: 0, total: 0 };
  let done = node.task.status === "done" ? 1 : 0;
  let total = 1;
  for (const child of node.childKeys) {
    const sub = progress(child, nodes, guard);
    done += sub.done;
    total += sub.total;
  }
  return { done, total };
}
