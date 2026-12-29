import { useState } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import type { BoardStatus, BoardTask } from "../shared/board";
import { names } from "../shared/flow";
import { chrome, statusColor } from "./visual";

const mint = chrome.mintDeep;
const navy = chrome.navy;
const ink = chrome.ink;
const ice = chrome.mist;
const track = "#1a2c44";
const raised = "#243650";

const palette: Record<BoardStatus, string> = statusColor;

const pipeline: BoardStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
];
const aside: BoardStatus[] = ["on_hold", "canceled"];
const sequence: BoardStatus[] = [...pipeline, ...aside];

const arch = [0.46, 0.64, 0.82, 1, 0.82, 0.64, 0.46];

function isStatus(value: string): value is BoardStatus {
  return sequence.includes(value as BoardStatus);
}

function clock(stamp: number) {
  if (!Number.isFinite(stamp) || stamp <= 0) return "";
  return new Date(stamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function EmptyMark({ tall }: { tall: boolean }) {
  const height = tall ? 96 : 72;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: tall ? 228 : 184, height, justifyContent: "flex-end" }}
    >
      <View
        style={{ flexDirection: "row", alignItems: "flex-end", gap: 7, height }}
      >
        {arch.map((portion, index) => (
          <View
            key={sequence[index]}
            style={{
              flex: 1,
              height: Math.round(height * portion),
              borderTopLeftRadius: 8,
              borderTopRightRadius: 8,
              borderWidth: 1.5,
              borderColor: index === 3 ? mint : chrome.line,
              backgroundColor:
                index === 3 ? "rgba(101,223,192,0.2)" : "transparent",
            }}
          />
        ))}
      </View>
    </View>
  );
}

export function Overview({
  theme,
  tasks,
  filter,
  focus,
  stamp,
  hasMore,
  onNew,
  disabled,
  project,
}: {
  theme: PluginScreenProps["theme"];
  tasks: BoardTask[];
  filter: string;
  focus: (s: string) => void;
  stamp: number;
  hasMore: boolean;
  onNew: () => void;
  disabled: boolean;
  project: string;
}) {
  const [width, setWidth] = useState(0);
  const [armed, arm] = useState("");
  const [actionFocus, setActionFocus] = useState(false);
  const compact = width < 720;
  const side = width >= 960;
  const pad = width >= 960 ? 22 : width >= 720 ? 18 : 14;
  const titleSize = side
    ? (theme.fontSize?.["4xl"] ?? 36)
    : width >= 720
      ? (theme.fontSize?.["3xl"] ?? 30)
      : (theme.fontSize?.["2xl"] ?? 26);
  const body = theme.fontSize?.base ?? 15;
  const counts = Object.fromEntries(
    sequence.map((status) => [status, 0]),
  ) as Record<BoardStatus, number>;
  for (const task of tasks) counts[task.status] += 1;
  const total = tasks.length;
  const done = counts.done;
  const max = Math.max(1, ...sequence.map((status) => counts[status]));
  const selected = isStatus(filter) ? filter : "";
  const name = project.trim();
  const updated = clock(stamp);
  const eyebrow = [name || "Board", updated && "Updated " + updated]
    .filter(Boolean)
    .join(" · ");
  const attention = counts.on_hold + counts.in_review;
  const detail = !total
    ? stamp > 0
      ? name
        ? name + " has no tasks yet."
        : "No tasks yet."
      : "Checking the latest tasks."
    : selected
      ? names[selected] +
        " · " +
        counts[selected] +
        " of " +
        total +
        ". Tap again to show every task." +
        (hasMore ? " Showing the first 100." : "")
      : (hasMore ? "Showing the first 100 tasks. " : "") +
        (attention
          ? counts.on_hold + " on hold · " + counts.in_review + " in review"
          : counts.in_progress +
            " active · " +
            (counts.todo + counts.backlog) +
            " queued") +
        " · Select a status to filter.";

  function pick(status: BoardStatus) {
    focus(selected === status ? "" : status);
  }

  function ring(id: string, on: boolean): ViewStyle {
    return {
      borderWidth: 2,
      borderColor:
        armed === id ? theme.colors.accent : on ? mint : "transparent",
    };
  }

  function skyline(statuses: BoardStatus[]) {
    const plot = side ? 96 : 80;
    return (
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        {statuses.map((status) => {
          const n = counts[status];
          const on = selected === status;
          const height =
            n === 0 ? 0 : Math.max(8, Math.round((n / max) * plot));
          return (
            <Pressable
              key={status}
              accessibilityRole="button"
              accessibilityHint={
                `${n} of ${total}. ${on ? "Clears the status filter" : "Filters tasks to this status"}`
              }
              accessibilityState={{ disabled }} aria-pressed={on}
              disabled={disabled}
              onPress={() => pick(status)}
              onFocus={() => arm(status)}
              onBlur={() => arm("")}
              style={({ pressed }) => ({
                flex: 1,
                minWidth: 0,
                alignItems: "center",
                gap: 6,
                opacity: disabled
                  ? 0.7
                  : pressed
                    ? 0.75
                    : selected && !on
                      ? 0.4
                      : 1,
              })}
            >
              <Text
                style={{
                  color: on ? chrome.white : ice,
                  fontSize: 12,
                  fontWeight: "700",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {n}
              </Text>
              <View
                style={{
                  height: plot,
                  width: "100%",
                  borderRadius: 8,
                  backgroundColor: track,
                  overflow: "hidden",
                  justifyContent: "flex-end",
                  ...ring(status, on),
                }}
              >
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: "50%",
                    height: 1,
                    backgroundColor: "rgba(197,214,237,0.22)",
                  }}
                />
                <View style={{ height, backgroundColor: palette[status] }} />
              </View>
              <Text
                numberOfLines={1}
                style={{
                  color: on ? "#ffffff" : ice,
                  fontSize: 11,
                  fontWeight: "600",
                }}
              >
                {names[status]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  function lanes(statuses: BoardStatus[]) {
    return statuses.map((status) => {
      const n = counts[status];
      const on = selected === status;
      const span = n === 0 ? 0 : Math.max(2, Math.round((n / max) * 100));
      return (
        <Pressable
          key={status}
          accessibilityRole="button"
          accessibilityHint={
            `${n} of ${total}. ${on ? "Clears the status filter" : "Filters tasks to this status"}`
          }
          accessibilityState={{ disabled }} aria-pressed={on}
          disabled={disabled}
          onPress={() => pick(status)}
          onFocus={() => arm(status)}
          onBlur={() => arm("")}
          style={({ pressed }) => ({
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 8,
            borderRadius: 10,
            backgroundColor: on ? raised : "transparent",
            opacity: disabled
              ? 0.7
              : pressed
                ? 0.75
                : selected && !on
                  ? 0.42
                  : 1,
            ...ring(status, on),
          })}
        >
          <Text
            numberOfLines={1}
            style={{
              width: 76,
              color: on ? "#ffffff" : ice,
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            {names[status]}
          </Text>
          <View
            style={{
              flex: 1,
              height: 12,
              borderRadius: 6,
              backgroundColor: track,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                width: (span + "%") as `${number}%`,
                height: "100%",
                borderRadius: 6,
                backgroundColor: palette[status],
              }}
            />
          </View>
          <Text
            style={{
              width: 28,
              textAlign: "right",
              color: on ? chrome.white : ice,
              fontSize: 13,
              fontWeight: "700",
              fontVariant: ["tabular-nums"],
            }}
          >
            {n}
          </Text>
        </Pressable>
      );
    });
  }

  const chart = (
    <View
      accessibilityLabel="Task distribution"
      style={{ flex: side ? 1.15 : undefined, gap: 8, minWidth: 0 }}
    >
      {compact ? (
        <View style={{ gap: 2 }}>
          {lanes(sequence.filter((s) => counts[s] || selected === s))}
        </View>
      ) : (
        <View style={{ gap: 10 }}>{skyline(sequence)}</View>
      )}
    </View>
  );

  const copy = (
    <View style={{ flex: side ? 0.85 : undefined, gap: 10, minWidth: 0 }}>
      <Text
        style={{
          color: mint,
          fontSize: 12,
          fontWeight: "700",
          letterSpacing: 0.3,
        }}
      >
        {eyebrow}
      </Text>
      <Text
        accessibilityRole="header"
        accessibilityLabel={
          total
            ? done +
              " of " +
              total +
              " done, " +
              Math.round((done / total) * 100) +
              " percent"
            : stamp > 0
              ? "Start your first task"
              : "Reading"
        }
        style={{ color: "#ffffff" }}
      >
        {total ? (
          <>
            <Text
              style={{
                fontSize: titleSize,
                fontWeight: "700",
                letterSpacing: -1,
                lineHeight: titleSize + 2,
              }}
            >
              {done}
            </Text>
            <Text style={{ fontSize: body + 2, fontWeight: "600", color: ice }}>
              {" "}
              of {total} done
            </Text>
          </>
        ) : (
          <Text
            style={{
              fontSize: titleSize,
              fontWeight: "700",
              letterSpacing: -0.7,
              lineHeight: titleSize + 2,
            }}
          >
            {stamp > 0 ? "Start your first task" : "Reading"}
          </Text>
        )}
      </Text>
      {!!total && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            height: 8,
            borderRadius: 4,
            backgroundColor: track,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              width: (Math.round((done / total) * 100) + "%") as `${number}%`,
              height: "100%",
              backgroundColor: mint,
            }}
          />
        </View>
      )}
      <Text
        accessibilityLiveRegion="polite"
        style={{ color: ice, fontSize: body, lineHeight: body + 7 }}
      >
        {detail}
      </Text>
      {!total && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New task"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onNew}
          onFocus={() => setActionFocus(true)}
          onBlur={() => setActionFocus(false)}
          style={({ pressed }) => ({
            alignSelf: side ? "flex-start" : "stretch",
            minHeight: 44,
            minWidth: 132,
            marginTop: 4,
            paddingHorizontal: 16,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: mint,
            borderWidth: 2,
            borderColor: actionFocus ? ink : "transparent",
            opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ color: ink, fontWeight: "700", fontSize: 15 }}>
            New task
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View
      collapsable={false}
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        setWidth((current) => (current === next ? current : next));
      }}
      style={{
        backgroundColor: navy,
        borderRadius: side ? 20 : 16,
        borderWidth: 1,
        borderColor: chrome.edge,
        padding: pad,
        gap: 16,
      }}
    >
      {compact && !total && (
        <View style={{ alignItems: "center" }}>
          <EmptyMark tall={false} />
        </View>
      )}
      <View
        style={{
          flexDirection: side ? "row" : "column",
          alignItems: side ? "center" : "stretch",
          gap: side ? 28 : 16,
        }}
      >
        {copy}
        {total ? chart : side ? <EmptyMark tall /> : null}
      </View>
    </View>
  );
}
