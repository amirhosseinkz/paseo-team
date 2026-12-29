import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import {
  useRpc,
  useWorkspace,
  useAgent,
  useAgents,
  useHosts,
  useWorkspaces,
  type AgentRef,
  type WorkspaceRef,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import { useReports } from "./capacity";
import { inboxNote, quotaAlerts } from "../shared/board";
import { activity, inScope, sessionTitle } from "./activity";
import { AttentionInbox } from "./AttentionInbox";
import { chrome, pagePad, ring } from "./visual";

function FilterChip({
  name,
  on,
  navy,
  mint,
  surface,
  border,
  foreground,
  action,
}: {
  name: string;
  on: boolean;
  navy: string;
  mint: string;
  surface: string;
  border: string;
  foreground: string;
  action: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      aria-pressed={on}
      onPress={action}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => ({
        flexGrow: 1,
        minHeight: 44,
        paddingHorizontal: 12,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: on ? navy : surface,
        ...ring(focused, on ? mint : foreground, on ? navy : border),
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: on ? mint : foreground, fontWeight: "700", fontSize: 13 }}>
        {name}
      </Text>
    </Pressable>
  );
}

type Scope = Pick<PluginScreenProps, "host" | "theme">;
const navy = chrome.navy,
  mint = chrome.mint,
  ice = chrome.ice;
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
type Location = { space: WorkspaceRef; projectId: string; projectName: string };
type Live = {
  hostId: string;
  workspaceId: string;
  projectId: string;
  running: boolean;
  reason: "permission" | "error" | null;
  expires: number;
};
const activityWindow = 5 * 60 * 1000;
type Publish = (id: string, next: Live | null) => void;

function Subscribe({
  agent,
  host,
  locations,
  publish,
}: {
  agent: AgentRef;
  host: string;
  locations: ReadonlyMap<string, Location>;
  publish: Publish;
}) {
  const snap = useAgent(agent);
  const location = snap && locations.get(snap.workspaceId);
  if (
    !snap ||
    !location ||
    snap.id !== agent.id ||
    (snap.status !== "running" &&
      snap.status !== "error" &&
      snap.attentionReason !== "permission") ||
    !inScope(snap, host, location.space.id)
  )
    return null;
  return <Signal {...{ host, location, publish, snap }} />;
}

// Validate the current workspace snapshot as well as its list membership.
// Expire locally even when the host stops emitting agent updates.
function Signal({
  host,
  location,
  publish,
  snap,
}: {
  host: string;
  location: Location;
  publish: Publish;
  snap: import("@getpaseo/plugin").PluginAgentSnapshot;
}) {
  const workspace = useWorkspace(location.space);
  const { projectId, space } = location;
  const item = activity(snap, host, space.id, Date.now());
  const valid =
    !!item &&
    item.status !== "unknown" &&
    !!workspace &&
    eligible(workspace, host) &&
    workspace.id === space.id &&
    workspace.projectId === projectId;
  const running = snap.status === "running";
  const reason =
    snap.attentionReason === "permission"
      ? "permission"
      : snap.status === "error"
        ? "error"
        : null;
  const expires = Date.parse(snap.lastActivityAt) + activityWindow;
  useEffect(() => {
    const left = expires - Date.now();
    if (
      !valid ||
      (!running && !reason) ||
      !(left > 0 && left <= activityWindow)
    )
      return;
    publish(snap.id, {
      hostId: host,
      workspaceId: space.id,
      projectId,
      running,
      reason,
      expires,
    });
    const timer = setTimeout(() => publish(snap.id, null), left);
    return () => {
      clearTimeout(timer);
      publish(snap.id, null);
    };
  }, [
    valid,
    expires,
    host,
    projectId,
    space.id,
    snap.id,
    running,
    reason,
    publish,
  ]);
  return null;
}

const boardKey = /^[A-Z][A-Z0-9]{0,9}-[1-9]\d{0,8}$/;

function BoardNote({
  projectId,
  task,
  color,
}: {
  projectId: string;
  task: string;
  color: string;
}) {
  const show = useRpc(inboxNote);
  const showRef = useRef(show);
  showRef.current = show;
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    showRef
      .current({ projectId, key: task })
      .then((result) => {
        if (!active) return;
        setNote(result.key === task ? result.note : null);
      })
      .catch(() => {
        if (active) setNote(null);
      });
    return () => {
      active = false;
    };
  }, [projectId, task]);
  return note ? <Text style={{ color, fontSize: 13, lineHeight: 18 }}>{note}</Text> : null;
}

function ThreadLink({
  host,
  theme,
  navigation,
  agent,
  location,
  reason,
}: Scope & {
  navigation: PluginScreenProps["navigation"];
  agent: AgentRef;
  location: Location;
  reason: NonNullable<Live["reason"]>;
}) {
  const snap = useAgent(agent);
  const workspace = useWorkspace(location.space);
  const [focus, set] = useState(false);
  function current() {
    if (
      !snap ||
      !workspace ||
      !eligible(workspace, host.id) ||
      workspace.id !== location.space.id ||
      workspace.projectId !== location.projectId ||
      agent.hostId !== host.id ||
      snap.id !== agent.id ||
      (reason === "permission"
        ? snap.attentionReason !== "permission"
        : snap.status !== "error")
    )
      return null;
    const item = activity(snap, host.id, workspace.id, Date.now());
    return item && item.status !== "unknown" ? item : null;
  }
  const item = current();
  if (!snap || !item) return null;
  const title = sessionTitle(snap.title, item.name + " session");
  const reasonLabel = reason === "permission" ? "Permission" : "Error";
  const time = new Date(snap.lastActivityAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const hostLabel = host.label || "Local host";
  const summary = [reasonLabel, item.task, time].join(" · ");
  const detail =
    `Host: ${hostLabel} · Agent: ${item.name} · ${item.role} · ` +
    `Agent ID: ${agent.id}`;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!navigation}
      accessibilityState={{ disabled: !navigation }}
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      onPress={() => {
        if (navigation && current())
          navigation.openAgent({ serverId: host.id, agentId: agent.id });
      }}
      style={({ pressed }) => ({
        backgroundColor: pressed
          ? theme.colors.surface2
          : theme.colors.surface1,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: focus ? theme.colors.foreground : "transparent",
        padding: 10,
        gap: 4,
        minHeight: 44,
      })}
    >
      <Text
        numberOfLines={2}
        style={{ color: theme.colors.foreground, fontWeight: "600" }}
      >
        {navigation ? "Open thread" : "Thread unavailable"} · {title}
      </Text>
      <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>
        {summary}
      </Text>
      <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>
        {detail}
      </Text>
      {boardKey.test(item.task) && (
        <BoardNote
          key={JSON.stringify([host.id, location.projectId, item.task])}
          projectId={location.projectId}
          task={item.task}
          color={theme.colors.foreground}
        />
      )}
    </Pressable>
  );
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
  navigation,
  host,
  theme,
  enter,
  missing,
  guide,
}: {
  guide?: React.ReactNode;
  enter: (id: string, projectId: string) => void;
  missing: boolean;
  navigation?: PluginScreenProps["navigation"];
} & Scope) {
  const [q, find] = useState(""),
    [expanded, expand] = useState<string | null>(null),
    [filter, choose] = useState<Filter>("All"),
    [width, setWidth] = useState(0),
    [searchFocus, setSearchFocus] = useState(false),
    [live, setLive] = useState<ReadonlyMap<string, Live>>(() => new Map());
  const c = theme.colors;
  const publish = useCallback((id: string, next: Live | null) => {
    setLive((prev) => {
      const current = prev.get(id) ?? null;
      if (
        (!current && !next) ||
        (current &&
          next &&
          current.hostId === next.hostId &&
          current.workspaceId === next.workspaceId &&
          current.running === next.running &&
          current.reason === next.reason &&
          current.expires === next.expires &&
          current.projectId === next.projectId)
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
  const online = useHosts().some(
    (h) => h.serverId === host.id && h.status === "online",
  );
  // Search narrows picker rows, never the host-wide inbox.
  const all = useWorkspaces({
    hosts: [host.id],
    where: (w) => eligible(w, host.id),
    groupBy: (w) => ({
      key: w.projectId!,
      title: w.projectDisplayName || w.name,
    }),
  });
  const locations = new Map<string, Location>();
  for (const group of all)
    for (const space of group.items) {
      if (space.hostId === host.id && space.id && group.key)
        locations.set(space.id, {
          space,
          projectId: group.key,
          projectName: group.title || "Project",
        });
    }
  const quota = useRpc(quotaAlerts);
  const projects = [...new Set(Array.from(locations.values(), v => v.projectId))].sort();
  const exhausted = useReports(
    online && projects.length ? JSON.stringify([host.id, projects]) : "",
    () => quota({ projects }),
  );
  const refs = useAgents({
    hosts: [host.id],
    where: (agent) =>
      online &&
      locations.has(agent.workspaceId) &&
      inScope(agent, host.id, agent.workspaceId),
  });
  const unique = new Map(
    refs
      .filter((a) => online && a.hostId === host.id && a.id)
      .map((a) => [a.id, a]),
  );
  const byWorkspace = new Map<string, { running: number; attention: number }>();
  const inbox = new Map<
    string,
    Location & {
      permissions: number;
      errors: number;
      threads: React.ReactNode[];
    }
  >();
  let runningTotal = 0,
    attentionTotal = 0;
  const now = Date.now();
  for (const [id, signal] of live) {
    const agent = unique.get(id);
    const location = locations.get(signal.workspaceId);
    if (
      !agent ||
      !location ||
      signal.hostId !== host.id ||
      signal.projectId !== location.projectId ||
      signal.expires <= now ||
      signal.expires > now + activityWindow
    )
      continue;
    const { workspaceId, reason } = signal;
    if (reason) {
      let item = inbox.get(workspaceId);
      if (!item) {
        item = { ...location, permissions: 0, errors: 0, threads: [] };
        inbox.set(workspaceId, item);
      }
      if (reason === "permission") item.permissions++;
      else item.errors++;
      item.threads.push(
        <ThreadLink
          key={agent.key}
          {...{ host, theme, navigation, agent, location, reason }}
        />,
      );
    }
    if (!visible.has(workspaceId)) continue;
    const tally = byWorkspace.get(workspaceId) ?? { running: 0, attention: 0 };
    if (signal.running) {
      tally.running++;
      runningTotal++;
    }
    if (reason) {
      tally.attention++;
      attentionTotal++;
    }
    byWorkspace.set(workspaceId, tally);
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
          padding: pagePad(width),
          gap: width > 0 && width < 560 ? 12 : 14,
          width: "100%",
          alignSelf: "center",
          maxWidth: 880,
          paddingBottom: 60,
        }}
      >
        {Array.from(unique.values(), (agent) => (
          <Subscribe
            key={agent.id}
            agent={agent}
            locations={locations}
            host={host.id}
            publish={publish}
          />
        ))}
        <View
          style={{
            backgroundColor: navy,
            padding: width > 0 && width < 420 ? 14 : 20,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: chrome.edge,
            gap: 10,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              color: mint,
              fontWeight: "700",
              letterSpacing: 1.2,
            }}
          >
            TEAM KIT / {host.label || "Paseo"}
          </Text>
          <Text
            accessibilityRole="header"
            style={{
              fontSize: width > 0 && width < 420 ? 26 : 32,
              lineHeight: width > 0 && width < 420 ? 32 : 38,
              fontWeight: "800",
              letterSpacing: -0.5,
              color: chrome.white,
            }}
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
              ...ring(searchFocus, mint, chrome.line),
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
              onFocus={() => setSearchFocus(true)}
              onBlur={() => setSearchFocus(false)}
              style={{
                flex: 1,
                minWidth: 0,
                color: chrome.white,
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
        {guide}
        {!online && (
          <Text accessibilityLiveRegion="polite" style={{ color: c.foreground }}>
            Host offline. Reconnect in Paseo to see current activity.
          </Text>
        )}
        {online && (inbox.size > 0 || exhausted.length > 0) && (
          <View style={{ gap: 8 }}>
            <AttentionInbox
              {...{ host, theme, enter }}
              exhausted={exhausted}
              items={Array.from(inbox.values())}
            />
          </View>
        )}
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
                <FilterChip
                  key={name}
                  name={name}
                  on={on}
                  navy={navy}
                  mint={mint}
                  surface={c.surface2}
                  border={c.border}
                  foreground={c.foreground}
                  action={() => choose(name)}
                />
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
