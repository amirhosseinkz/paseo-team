import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  useAgent,
  useAgents,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import { activity, inScope, sessionTitle } from "./activity";
import { chrome, ring } from "./visual";

type Props = Pick<PluginScreenProps, "theme" | "host" | "navigation"> & {
  workspaceId: string;
};
type Agent = Extract<ReturnType<typeof useAgents>[number], { kind: "agent" }>;

function SessionRow({
  agent,
  host,
  theme,
  workspaceId,
  navigation,
  now,
}: Props & {
  agent: Agent;
  now: number;
}) {
  const [focused, setFocused] = useState(false);
  const session = useAgent(agent);
  if (!session || session.id !== agent.id) return null;
  const item = activity(session, host.id, workspaceId, now);
  if (!item) return null;

  const c = theme.colors;
  const fallback = item.task === "Task unlinked" ? item.role : item.task;
  const title = sessionTitle(session.title, fallback);
  const state =
    item.status === "running"
      ? "Running"
      : item.status === "initializing"
        ? "Starting"
        : item.status === "idle"
          ? "Idle"
          : item.status === "error"
            ? "Error"
            : "Unknown";
  const color =
    item.status === "error"
      ? c.statusDanger
      : item.note === "Awaiting permission"
        ? c.statusWarning
        : item.status === "running"
          ? c.statusSuccess
          : c.foregroundMuted;
  const note = item.note === "Idle reason unknown" ? "" : item.note;
  const details = [
    item.name,
    item.status === "unknown" && note ? "" : state,
    item.task === "Task unlinked" ? "" : item.task,
    note,
  ]
    .filter(Boolean)
    .join(" · ");
  const time =
    item.elapsed === "Time unknown" ? item.elapsed : item.elapsed + " ago";

  return (
    <Pressable
      accessible
      accessibilityRole={navigation ? "button" : "text"}
      accessibilityHint={navigation ? "Opens the original thread" : undefined}
      accessibilityState={{ disabled: !navigation }}
      disabled={!navigation}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={() =>
        navigation?.openAgent({ serverId: host.id, agentId: agent.id })
      }
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 52,
        minWidth: 0,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderRadius: 12,
        borderBottomWidth: 0,
        backgroundColor: pressed ? c.surface2 : "transparent",
        ...ring(focused, c.foreground, "transparent"),
      })}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 11,
          backgroundColor: chrome.raised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: chrome.mint, fontWeight: "700" }}>
          {item.name
            .split(" ")
            .map((x) => x[0])
            .join("")}
        </Text>
        <View
          style={{
            position: "absolute",
            right: -2,
            bottom: -2,
            width: 10,
            height: 10,
            borderRadius: 6,
            backgroundColor: color,
            borderWidth: 1,
            borderColor: c.surface1,
          }}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text
          numberOfLines={1}
          style={{
            color: c.foreground,
            fontSize: theme.fontSize?.base ?? 14,
            fontWeight: "600",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            color: c.foregroundMuted,
            fontSize: theme.fontSize?.sm ?? 12,
          }}
        >
          {details}
        </Text>
      </View>
      <Text
        style={{
          color: c.foregroundMuted,
          fontSize: theme.fontSize?.sm ?? 12,
          fontVariant: ["tabular-nums"],
        }}
      >
        {time}
      </Text>
      {navigation && <Text style={{ color: c.foregroundMuted }}>›</Text>}
    </Pressable>
  );
}

export function Sessions({ host, theme, workspaceId, navigation }: Props) {
  const refs = useAgents({
    hosts: [host.id],
    where: (session) => inScope(session, host.id, workspaceId),
    orderBy: ["lastActivityAt", "desc"],
  });
  const unique = new Map<string, Agent>();
  for (const ref of refs) {
    if (
      host.id &&
      workspaceId &&
      ref.hostId === host.id &&
      ref.id &&
      !unique.has(ref.id)
    ) {
      unique.set(ref.id, ref);
    }
  }

  // Refresh relative times locally. Session data comes from native subscriptions.
  const hasRows = unique.size > 0;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!hasRows) return;
    const timer = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, [hasRows]);

  if (!hasRows)
    return (
      <Text style={{ color: theme.colors.foregroundMuted }}>No sessions</Text>
    );
  const now = Date.now();
  return (
    <View>
      {Array.from(unique.values(), (agent) => (
        <SessionRow
          key={agent.key}
          agent={agent}
          host={host}
          theme={theme}
          workspaceId={workspaceId}
          navigation={navigation}
          now={now}
        />
      ))}
    </View>
  );
}
