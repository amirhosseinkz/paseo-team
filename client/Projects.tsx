import { useCallback, useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import {
  useWorkspace,
  useAgent,
  useAgents,
  useWorkspaces,
  type AgentRef,
  type WorkspaceRef,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import { inScope } from "./activity";

type Scope = Pick<PluginScreenProps, "host" | "theme">;
const navy = "#11243a",
  mint = "#83f1ca",
  ice = "#cadef2";
export function eligible(
  w: {
    hostId: string;
    projectId: string | null;
    archivingAt: string | null;
    background: boolean;
  },
  host: string,
) {
  return w.hostId === host && !w.background && !w.archivingAt && !!w.projectId;
}
const filters = ["All", "Running", "Needs attention"] as const;
type Filter = (typeof filters)[number];
type Live = { workspaceId: string; running: boolean; attention: boolean };
function Subscribe({
  agent,
  host,
  publish,
}: {
  agent: AgentRef;
  host: string;
  publish: (id: string, next: Live | null) => void;
}) {
  const snap = useAgent(agent);
  const workspaceId = snap && snap.id === agent.id ? snap.workspaceId : "";
  const valid =
    !!snap && snap.id === agent.id && inScope(snap, host, snap.workspaceId);
  const running = !!snap && valid && snap.status === "running";
  const attention =
    !!snap &&
    valid &&
    (snap.status === "error" || snap.attentionReason === "permission");
  useEffect(() => {
    publish(agent.id, valid ? { workspaceId, running, attention } : null);
  }, [agent.id, attention, publish, running, valid, workspaceId]);
  useEffect(() => () => publish(agent.id, null), [agent.id, publish]);
  return null;
}
function Entry({
  host,
  theme,
  space,
  enter,
  projectId,
  standalone,
  running,
  attention,
}: {
  space: WorkspaceRef;
  enter: (id: string, projectId: string) => void;
  projectId: string;
  standalone: boolean;
  running: number;
  attention: number;
} & Scope) {
  const w = useWorkspace(space),
    c = theme.colors;
  const [focus, set] = useState(false);
  if (
    !w ||
    w.id !== space.id ||
    w.projectId !== projectId ||
    !eligible(w, host.id)
  )
    return null;
  const title = w.title || w.name;
  const name = w.projectDisplayName || w.name;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        "Enter " + name + " / " + title + (w.branch ? " / " + w.branch : "")
      }
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      onPress={() => enter(space.id, projectId)}
      style={({ pressed }) => ({
        backgroundColor: pressed
          ? c.surface2
          : standalone
            ? c.surface1
            : c.surface0,
        borderWidth: 2,
        borderColor: focus
          ? c.foreground
          : standalone
            ? c.border
            : "transparent",
        borderRadius: 16,
        padding: 15,
        gap: 10,
        minHeight: 54,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {standalone && (
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: navy,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontWeight: "800", color: mint, fontSize: 17 }}>
              {name.slice(0, 2).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={{ fontSize: 17, fontWeight: "700", color: c.foreground }}
          >
            {standalone ? name : title}
          </Text>
          <Text style={{ fontSize: 13, color: c.foregroundMuted }}>
            {[standalone && title !== name ? title : "", w.branch || w.kind]
              .filter(Boolean)
              .join("  /  ") || "Workspace"}
          </Text>
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Text style={{ flexGrow: 1, color: c.foregroundMuted, fontSize: 13 }}>
          {[
            running ? running + " running" : "",
            attention ? attention + " need attention" : "",
          ]
            .filter(Boolean)
            .join(" · ") || (standalone ? "1 workspace" : "No active runs")}
        </Text>
        <Text
          style={{
            fontSize: 13,
            fontWeight: "700",
            color: navy,
            backgroundColor: mint,
            borderRadius: 9,
            paddingVertical: 8,
            paddingHorizontal: 12,
          }}
        >
          Enter office →
        </Text>
      </View>
    </Pressable>
  );
}
export function Projects({
  host,
  theme,
  enter,
  missing,
}: {
  enter: (id: string, projectId: string) => void;
  missing: boolean;
} & Scope) {
  const [q, find] = useState(""),
    [expanded, expand] = useState<string | null>(null),
    [filter, choose] = useState<Filter>("All"),
    [width, setWidth] = useState(0),
    [live, setLive] = useState<ReadonlyMap<string, Live>>(() => new Map());
  const c = theme.colors;
  const publish = useCallback((id: string, next: Live | null) => {
    setLive((prev) => {
      const current = prev.get(id) ?? null;
      if (
        (!current && !next) ||
        (current &&
          next &&
          current.workspaceId === next.workspaceId &&
          current.running === next.running &&
          current.attention === next.attention)
      )
        return prev;
      const map = new Map(prev);
      if (next) map.set(id, next);
      else map.delete(id);
      return map;
    });
  }, []);
  const groups = useWorkspaces({
    hosts: [host.id],
    where: (w) =>
      eligible(w, host.id) &&
      [w.projectDisplayName, w.name, w.title, w.branch]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
    orderBy: ["lastPromptAt", "desc"],
    groupBy: (w) => ({
      key: w.projectId!,
      title: w.projectDisplayName || w.name,
    }),
  });
  const visible = new Set(
    groups.flatMap((g) => g.items.map((space) => space.id)),
  );
  const refs = useAgents({
    hosts: [host.id],
    where: (agent) =>
      visible.has(agent.workspaceId) &&
      inScope(agent, host.id, agent.workspaceId),
  });
  const unique = [...new Map(refs.map((agent) => [agent.id, agent])).values()];
  const byWorkspace = new Map<string, { running: number; attention: number }>();
  let runningTotal = 0,
    attentionTotal = 0;
  for (const row of live.values()) {
    if (!visible.has(row.workspaceId)) continue;
    const tally = byWorkspace.get(row.workspaceId) ?? {
      running: 0,
      attention: 0,
    };
    if (row.running) {
      tally.running += 1;
      runningTotal += 1;
    }
    if (row.attention) {
      tally.attention += 1;
      attentionTotal += 1;
    }
    byWorkspace.set(row.workspaceId, tally);
  }
  const shown = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((space) => {
        const tally = byWorkspace.get(space.id) ?? { running: 0, attention: 0 };
        if (filter === "Running") return tally.running > 0;
        if (filter === "Needs attention") return tally.attention > 0;
        return true;
      }),
    }))
    .filter((g) => g.items.length > 0);
  const count = shown.reduce((total, g) => total + g.items.length, 0);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.surface0 }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        onLayout={(event) => {
          const next = Math.round(event.nativeEvent.layout.width);
          setWidth((current) => (current === next ? current : next));
        }}
        style={{
          padding: 16,
          gap: 14,
          width: "100%",
          alignSelf: "center",
          maxWidth: 880,
          paddingBottom: 60,
        }}
      >
        {unique.map((agent) => (
          <Subscribe
            key={agent.id}
            agent={agent}
            host={host.id}
            publish={publish}
          />
        ))}
        <View
          style={{
            backgroundColor: navy,
            padding: 20,
            borderRadius: 20,
            gap: 10,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              color: mint,
              fontWeight: "700",
              letterSpacing: 1.5,
            }}
          >
            TEAM KIT / {host.label || "Paseo"}
          </Text>
          <Text
            accessibilityRole="header"
            style={{ fontSize: 29, fontWeight: "800", color: "white" }}
          >
            Choose a project
          </Text>
          <Text style={{ color: ice, lineHeight: 21 }}>
            Tasks belong to the project. Choose where your agents will work.
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              borderRadius: 12,
              paddingHorizontal: 12,
              backgroundColor: "#233d58",
            }}
          >
            <TextInput
              value={q}
              onChangeText={find}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Project, workspace or branch"
              accessibilityLabel="Search projects"
              placeholderTextColor={ice}
              style={{
                flex: 1,
                minWidth: 0,
                color: "white",
                fontSize: 15,
                minHeight: 48,
              }}
            />
            {!!q && (
              <Pressable
                onPress={() => find("")}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={{ padding: 10 }}
              >
                <Text style={{ color: mint }}>Clear</Text>
              </Pressable>
            )}
          </View>
        </View>
        {missing && (
          <Text accessibilityRole="alert" style={{ color: c.foreground }}>
            The requested workspace is unavailable. Select a workspace to
            continue.
          </Text>
        )}

        <View
          style={{
            backgroundColor: c.surface1,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 16,
            padding: 12,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
            <Text
              style={{ color: c.foreground, fontWeight: "800", fontSize: 16 }}
            >
              {runningTotal} running
            </Text>
            <Text
              style={{ color: c.foreground, fontWeight: "700", fontSize: 16 }}
            >
              {attentionTotal} need attention
            </Text>
          </View>
          <View
            style={{ flexDirection: width < 420 ? "column" : "row", gap: 6 }}
          >
            {filters.map((name) => {
              const on = filter === name;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  accessibilityState={{ selected: on }}
                  aria-pressed={on}
                  onPress={() => choose(name)}
                  style={({ pressed }) => ({
                    flexGrow: 1,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: on ? navy : c.surface2,
                    borderWidth: 1,
                    borderColor: on ? navy : c.border,
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Text
                    style={{
                      color: on ? mint : c.foreground,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                  >
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Text
          style={{ fontSize: 13, color: c.foregroundMuted, fontWeight: "600" }}
        >
          {shown.length} {shown.length === 1 ? "project" : "projects"} / {count}{" "}
          {count === 1 ? "workspace" : "workspaces"} · Recent first
        </Text>
        {shown.map((g) => {
          const open = expanded === g.key;
          const stats = g.items.reduce(
            (sum, space) => {
              const tally = byWorkspace.get(space.id) ?? {
                running: 0,
                attention: 0,
              };
              return {
                running: sum.running + tally.running,
                attention: sum.attention + tally.attention,
              };
            },
            { running: 0, attention: 0 },
          );
          const entries = g.items.map((space) => {
            const tally = byWorkspace.get(space.id) ?? {
              running: 0,
              attention: 0,
            };
            return (
              <Entry
                {...{ space, host, theme, enter }}
                key={space.key}
                projectId={g.key}
                standalone={g.items.length === 1}
                running={tally.running}
                attention={tally.attention}
              />
            );
          });
          return g.items.length === 1 ? (
            entries
          ) : (
            <View
              key={g.key}
              style={{
                borderWidth: 1,
                borderColor: c.border,
                borderRadius: 16,
                backgroundColor: c.surface1,
                padding: 12,
                gap: 8,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => expand(open ? null : g.key)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 6,
                  minHeight: 56,
                  gap: 10,
                }}
              >
                <View style={{ flex: 1, gap: 5 }}>
                  <Text
                    style={{
                      fontSize: 18,
                      color: c.foreground,
                      fontWeight: "700",
                    }}
                  >
                    {g.title}
                  </Text>
                  <Text style={{ color: c.foregroundMuted }}>
                    {g.items.length} workspaces
                  </Text>
                  <Text style={{ color: c.foregroundMuted }}>
                    {stats.running} running · {stats.attention} need attention
                  </Text>
                </View>
                <Text style={{ fontSize: 22, color: c.foreground }}>
                  {open ? "−" : "+"}
                </Text>
              </Pressable>
              {open && entries}
            </View>
          );
        })}
        {!shown.length && (
          <Text style={{ color: c.foregroundMuted }}>
            {q.trim() && !groups.length
              ? "No matching projects."
              : groups.length
                ? "No projects match this activity."
                : "Open a project in Paseo to see its workspaces here."}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}
