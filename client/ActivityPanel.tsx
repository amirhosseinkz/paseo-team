import { useState, useEffect } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import {
  useAgent,
  useAgents,
  useHosts,
  type PluginWorkspacePanelProps,
} from "@getpaseo/plugin/client";
import { activity, inScope } from "./activity";
import { ring } from "./visual";

type Props = PluginWorkspacePanelProps;
export function Row({
  panel,
  agent,
  now,
}: {
  panel: Pick<Props, "host" | "workspaceId" | "theme" | "navigation">;
  agent: Extract<ReturnType<typeof useAgents>[number], { kind: "agent" }>;
  now: number;
}) {
  const session = useAgent(agent);
  const c = panel.theme.colors;
  const [focused, setFocused] = useState(false);
  const item =
    session && activity(session, panel.host.id, panel.workspaceId, now);
  if (!item || !session) return null;
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 14,
        padding: 14,
        gap: 8,
        minWidth: 0,
        backgroundColor: c.surface1,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: c.surface2,
          }}
        >
          <Text style={{ color: c.foreground, fontWeight: "700" }}>
            {item.name[0]}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontWeight: "600", color: c.foreground }}>
            {item.name} · {item.role}
          </Text>
          <Text style={{ color: c.foregroundMuted }}>{item.task}</Text>
        </View>
      </View>
      <Text style={{ color: c.foreground }}>
        {item.status} · Last activity {item.elapsed}
      </Text>
      {item.note ? (
        <Text style={{ color: c.foregroundMuted }}>{item.note}</Text>
      ) : null}
      {panel.navigation ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens the original thread"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPress={() =>
            panel.navigation?.openAgent({
              agentId: session.id,
              serverId: panel.host.id,
            })
          }
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: 12,
            borderRadius: 10,
            backgroundColor: pressed ? c.surface2 : c.surface0,
            ...ring(focused, c.foreground ?? c.accent),
          })}
        >
          <Text style={{ color: c.accent ?? c.foreground, fontWeight: "700" }}>
            Open original thread ↗
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
export function ActivityPanel(panel: Props) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  const online = useHosts().some(
    (h) => h.serverId === panel.host.id && h.status === "online",
  );
  const refs = useAgents({
    hosts: [panel.host.id],
    where: (s) => inScope(s, panel.host.id, panel.workspaceId),
    orderBy: ["lastActivityAt", "desc"],
  });
  const unique = new Map(refs.map((r) => [r.id, r]));
  const c = panel.theme.colors;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, minWidth: 0 }}>
      <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, fontWeight: "700", color: c.foreground }}>
        Workspace activity
      </Text>
      <Text style={{ color: c.foregroundMuted }}>
        {!online
          ? "Host offline"
          : unique.size
            ? "Visible sessions · Activity older than five minutes is stale"
            : "No visible sessions"}
      </Text>
      {online &&
        Array.from(unique.values(), (ref) => (
          <Row key={ref.key} panel={panel} agent={ref} now={now} />
        ))}
    </ScrollView>
  );
}
