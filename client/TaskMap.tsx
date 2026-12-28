import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { BoardTask } from "../shared/board";

const navy = "#102337";
const ink = "#e4f1ff";
const mint = "#83f1ca";
const rail = "#3d5c78";
const card = "#173049";
const track = "#0c1928";

const statusColor: Record<BoardTask["status"], string> = {
  backlog: "#a0adc4",
  todo: "#cee1f7",
  in_progress: "#79bfff",
  on_hold: "#ffc16f",
  in_review: "#c2abff",
  done: mint,
  canceled: "#efaab8",
};

const statusLabel: Record<BoardTask["status"], string> = {
  backlog: "Backlog",
  todo: "Ready",
  in_progress: "Active",
  on_hold: "On hold",
  in_review: "Review",
  done: "Done",
  canceled: "Canceled",
};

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

function progress(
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

function parentIds(model: TaskMapModel) {
  return [...model.nodes.values()]
    .filter((node) => node.childKeys.length > 0)
    .map((node) => node.task.key);
}

function Chip({
  label,
  accessibilityLabel,
  disabled = false,
  expanded,
  onPress,
  primary = false,
}: {
  label: string;
  accessibilityLabel: string;
  disabled?: boolean;
  expanded?: boolean;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexBasis: 140,
        minHeight: 44,
        paddingHorizontal: 12,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: primary ? mint : "#203854",
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: primary ? navy : ink, fontWeight: "700", fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Branch({
  id,
  depth,
  model,
  closed,
  disabled,
  open,
  toggle,
}: {
  id: string;
  depth: number;
  model: TaskMapModel;
  closed: (key: string) => boolean;
  disabled: boolean;
  open: (key: string) => void;
  toggle: (key: string) => void;
}) {
  const node = model.nodes.get(id);
  if (!node) return null;
  const { task, childKeys, note } = node;
  const fold = childKeys.length > 0 && closed(task.key);
  const score = progress(task.key, model.nodes);
  const pct = score.total ? Math.round((100 * score.done) / score.total) : 0;
  const noteText =
    note === "missing"
      ? "Parent " + task.parentKey + " is not on this board"
      : note === "self"
        ? "Parent points at this task"
        : note === "cycle"
          ? "Link skipped to break a cycle"
          : "";
  return (
    <View style={{ gap: 8, minWidth: 0 }}>
      <View
        style={{
          backgroundColor: card,
          borderRadius: 12,
          padding: 12,
          gap: 8,
          borderWidth: 1,
          borderColor: "#2c4a66",
          minWidth: 0,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: statusColor[task.status],
            }}
          />
          <Text style={{ color: mint, fontWeight: "800", fontSize: 13 }}>{task.key}</Text>
          <Text style={{ flex: 1, minWidth: 0, color: ink, fontSize: 13 }} numberOfLines={1}>
            {statusLabel[task.status]}
            {depth > 3 ? "  ·  Depth " + depth : ""}
          </Text>
        </View>
        <Text style={{ color: ink, fontSize: 16, fontWeight: "700", lineHeight: 21 }} numberOfLines={3}>
          {task.title}
        </Text>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ height: 6, borderRadius: 3, backgroundColor: track, overflow: "hidden" }}
        >
          <View style={{ width: (pct + "%") as `${number}%`, height: 6, backgroundColor: mint }} />
        </View>
        <Text style={{ color: "#b7cbe0", fontSize: 12, lineHeight: 18 }}>
          {score.done} of {score.total} done
          {task.stage ? "  ·  " + task.stage : ""}
          {noteText ? "  ·  " + noteText : ""}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {childKeys.length > 0 && (
            <Chip
              label={fold ? "Expand" : "Collapse"}
              accessibilityLabel={(fold ? "Expand " : "Collapse ") + task.key}
              expanded={!fold}
              onPress={() => toggle(task.key)}
            />
          )}
          <Chip
            label="Open"
            accessibilityLabel={
              "Open " + task.key + ", " + task.title + ", " + statusLabel[task.status]
            }
            disabled={disabled}
            primary
            onPress={() => open(task.key)}
          />
        </View>
      </View>
      {!fold && childKeys.length > 0 && (
        <View
          style={
            depth < 3
              ? {
                  marginLeft: 12,
                  paddingLeft: 8,
                  borderLeftWidth: 2,
                  borderLeftColor: rail,
                  gap: 8,
                  minWidth: 0,
                }
              : { gap: 8, minWidth: 0 }
          }
        >
          {childKeys.map((child) => (
            <Branch
              key={child}
              id={child}
              depth={depth + 1}
              model={model}
              closed={closed}
              disabled={disabled}
              open={open}
              toggle={toggle}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export function TaskMap({
  tasks,
  open,
  disabled,
}: {
  tasks: BoardTask[];
  open: (key: string) => void;
  disabled: boolean;
}) {
  const model = useMemo(() => buildTaskMap(tasks), [tasks]);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string> | null>(null);
  const known = useRef(new Set<string>());
  useEffect(() => {
    const parents = parentIds(model);
    setCollapsed((prev) => {
      if (prev === null) {
        for (const key of parents) known.current.add(key);
        return prev;
      }
      const next = new Set(prev);
      let changed = false;
      for (const key of parents) {
        if (!known.current.has(key)) {
          known.current.add(key);
          next.add(key);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [model]);
  const closed = (key: string) => collapsed === null || collapsed.has(key);
  const parents = parentIds(model);
  const allClosed = parents.every(closed);
  const allOpen = parents.length > 0 && parents.every((key) => !closed(key));
  return (
    <View accessibilityLabel="Task map" style={{ gap: 10, minWidth: 0 }}>
      <Text accessibilityRole="header" style={{ color: ink, fontSize: 20, fontWeight: "800" }}>
        Task map
      </Text>
      <Text style={{ color: mint, fontWeight: "700", fontSize: 12, letterSpacing: 0.4 }}>
        {model.nodes.size} tasks · {model.roots.length}{" "}
        {model.roots.length === 1 ? "root" : "roots"}
      </Text>
      {parents.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip
            label="Expand all"
            accessibilityLabel="Expand all"
            disabled={allOpen}
            onPress={() => setCollapsed(new Set())}
          />
          <Chip
            label="Collapse all"
            accessibilityLabel="Collapse all"
            disabled={allClosed}
            onPress={() => setCollapsed(new Set(parents))}
          />
        </View>
      )}
      {!model.roots.length && <Text style={{ color: ink }}>No tasks on this map.</Text>}
      {model.roots.map((id) => (
        <Branch
          key={id}
          id={id}
          depth={0}
          model={model}
          closed={closed}
          disabled={disabled}
          open={open}
          toggle={(key) =>
            setCollapsed((prev) => {
              const next = new Set(prev ?? parents);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            })
          }
        />
      ))}
    </View>
  );
}
