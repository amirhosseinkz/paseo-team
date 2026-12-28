import { useState, useEffect } from "react";
import { View, Text, Pressable } from "react-native";
import {
  useAgent,
  useAgents,
  useRpc,
  type AgentRef,
} from "@getpaseo/plugin/client";
import { sessionMetrics, capacity, type BoardTask } from "../shared/board";
import { inScope, sessionTitle } from "./activity";
const ink = "#e4f1ff",
  mint = "#83f1ca";
function Action({
  name,
  run,
  disabled = false,
}: {
  name: string;
  run: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={run}
      style={{
        padding: 12,
        minHeight: 44,
        backgroundColor: "#203854",
        borderRadius: 10,
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <Text style={{ color: ink }}>{name}</Text>
    </Pressable>
  );
}
type Scope = { host: string; workspace: string };
function Candidate({
  agent,
  scope,
  choose,
  disabled,
}: {
  agent: AgentRef;
  scope: Scope;
  choose: (id: string) => void;
  disabled: boolean;
}) {
  const a = useAgent(agent);
  if (!a || a.id !== agent.id || !inScope(a, scope.host, scope.workspace))
    return null;
  const label = sessionTitle(a.title, "Session") + " · " + a.id.slice(0, 6);
  return <Action name={label} disabled={disabled} run={() => choose(a.id)} />;
}
export function Linker({
  taskKey,
  pending,
  scope,
  attach,
  disabled,
  existing,
}: {
  scope: Scope;
  attach: (id: string) => void;
  disabled: boolean;
  existing: string[];
  taskKey: string;
  pending?: string;
}) {
  const [choice, choose] = useState("");
  const [visible, show] = useState(false);
  const agents = useAgents({
    hosts: [scope.host],
    where: (s) =>
      inScope(s, scope.host, scope.workspace) &&
      !existing.includes(s.id) &&
      (!s.labels?.task || s.labels.task === taskKey) &&
      (!pending || pending === s.id),
  });
  if (!agents.length) return null;
  return (
    <View
      style={{
        gap: 8,
        backgroundColor: "#11253a",
        padding: 12,
        borderRadius: 14,
      }}
    >
      <Action
        name={visible ? "Cancel link" : "Link an existing session"}
        disabled={disabled}
        run={() => {
          choose("");
          show(!visible);
        }}
      />
      {visible && (
        <>
          <Text style={{ color: ink }}>
            Attach this task to a thread. No prompt will be sent.
          </Text>
          {agents
            .filter((a) => !choice || a.id === choice)
            .map((a) => (
              <Candidate
                key={a.id}
                agent={a}
                scope={scope}
                choose={choose}
                disabled={disabled}
              />
            ))}
          {choice && agents.some((a) => a.id === choice) && (
            <Action
              name="Confirm link"
              disabled={disabled}
              run={() => {
                attach(choice);
                show(false);
                choose("");
              }}
            />
          )}
        </>
      )}
    </View>
  );
}
type Report = {
  provider: string;
  remaining: number;
  reset: string | null;
  at: string;
};
function Metrics({
  agent,
  scope,
  projectId,
  stamp,
}: {
  agent: AgentRef;
  scope: Scope;
  projectId: string;
  stamp: number;
}) {
  const get = useRpc(sessionMetrics);
  const a = useAgent(agent);
  const [label, set] = useState("Loading…");
  const valid =
    a && a.id === agent.id && inScope(a, scope.host, scope.workspace);
  useEffect(() => {
    if (!valid) return;
    let active = true;
    get({ projectId, workspaceId: scope.workspace, threadId: agent.id }).then(
      (r) => {
        if (!active) return;
        const values = [];
        if (r.inputTokens !== undefined)
          values.push(r.inputTokens.toLocaleString() + " in");
        if (r.outputTokens !== undefined)
          values.push(r.outputTokens.toLocaleString() + " out");
        if (r.totalCostUsd !== undefined)
          values.push("$" + r.totalCostUsd.toFixed(4));
        if (r.contextWindowMaxTokens && r.contextWindowUsedTokens !== undefined)
          values.push(
            Math.round(
              (100 * r.contextWindowUsedTokens) / r.contextWindowMaxTokens,
            ) + "% context used",
          );
        set(values.join("  /  ") || "Usage not reported");
      },
      () => {
        if (active) set("Usage unavailable");
      },
    );
    return () => {
      active = false;
    };
  }, [valid, scope.workspace, projectId, agent.id, stamp]);
  if (!valid) return null;
  return (
    <View
      style={{
        gap: 4,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderColor: "#395471",
      }}
    >
      <Text style={{ color: mint }}>{sessionTitle(a.title, "Session")}</Text>
      <Text style={{ color: ink }}>{label}</Text>
    </View>
  );
}
export function Control({
  scope,
  projectId,
  tasks,
  open,
  locked,
  stamp,
}: {
  scope: Scope;
  projectId: string;
  tasks: BoardTask[];
  open: (k: string) => void;
  locked: boolean;
  stamp: number;
}) {
  const [view, set] = useState("");
  const [reports, save] = useState<Report[]>([]);
  const get = useRpc(capacity);
  useEffect(() => {
    if (view !== "Capacity") return;
    let current = true;
    save([]);
    get({ projectId }).then(
      (r) => {
        if (current) save(r);
      },
      () => {
        if (current) save([]);
      },
    );
    return () => {
      current = false;
    };
  }, [view, projectId, stamp]);
  const all = useAgents({
    hosts: [scope.host],
    where: (s) => inScope(s, scope.host, scope.workspace),
  });
  const active = useAgents({
    hosts: [scope.host],
    where: (s) =>
      inScope(s, scope.host, scope.workspace) && s.status === "running",
  });
  const attention = useAgents({
    hosts: [scope.host],
    where: (s) =>
      inScope(s, scope.host, scope.workspace) &&
      (s.status === "error" || s.attentionReason === "permission"),
  });
  const queue = tasks.filter((t) =>
    ["in_review", "on_hold"].includes(t.status),
  );
  const [limit, more] = useState(8);
  const sorted = [...tasks].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const tree: BoardTask[] = [];
  const seen = new Set<string>();
  function visit(t: BoardTask) {
    if (seen.has(t.key)) return;
    seen.add(t.key);
    tree.push(t);
    sorted.filter((child) => child.parentKey === t.key).forEach(visit);
  }
  sorted.filter((t) => !t.parentKey).forEach(visit);
  sorted.forEach(visit);
  const items =
    view === "Review queue" ? queue : view === "Task map" ? tree : [];
  return (
    <View
      style={{
        backgroundColor: "#102337",
        borderRadius: 16,
        padding: 14,
        gap: 10,
      }}
    >
      <Text style={{ color: mint, fontWeight: "700" }}>Mission control</Text>
      <Text style={{ color: ink }}>
        {all.length} sessions / {active.length} running / {attention.length}{" "}
        need attention
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {["Review queue", "Task map", "Capacity", "Session usage"].map(
          (tab) => (
            <Action
              key={tab}
              name={(view === tab ? "− " : "") + tab}
              run={() => {
                set(view === tab ? "" : tab);
                more(8);
              }}
            />
          ),
        )}
      </View>
      {view === "Capacity" && (
        <>
          <Text style={{ color: ink }}>
            Lowest remaining allowance per provider · recent reports only
          </Text>
          {!reports.length && (
            <Text style={{ color: ink }}>
              No verified capacity available. Check Paseo Usage before
              assigning.
            </Text>
          )}
          {reports.map((r) => (
            <View key={r.provider} style={{ gap: 4 }}>
              <Text style={{ color: ink }}>
                {sessionTitle(r.provider, "Provider")} ·{" "}
                {Math.floor(r.remaining)}% left
                {r.reset
                  ? " · resets " + new Date(r.reset).toLocaleString()
                  : ""}
              </Text>
              <View style={{ height: 6, backgroundColor: "#3f5970" }}>
                <View
                  style={{
                    height: 6,
                    width: `${r.remaining}%`,
                    backgroundColor: r.remaining < 15 ? "#ffad84" : mint,
                  }}
                />
              </View>
              {r.remaining < 15 && (
                <Text style={{ color: "#ffcb91" }}>
                  Prepare a handoff and confirm the writer has stopped before
                  replacing it.
                </Text>
              )}
            </View>
          ))}
        </>
      )}
      {view === "Session usage" && (
        <>
          <Text style={{ color: ink }}>
            Latest provider readings for {all.length} sessions. Token counts and
            costs may cover different time periods.
          </Text>
          {all.slice(0, limit).map((agent) => (
            <Metrics key={agent.id} {...{ agent, scope, projectId, stamp }} />
          ))}
          {all.length > limit && (
            <Action name="Show more" run={() => more(limit + 8)} />
          )}
        </>
      )}
      {!!view &&
        view !== "Capacity" &&
        view !== "Session usage" &&
        !items.length && (
          <Text style={{ color: ink }}>
            {stamp ? "No matching tasks on this page." : "Board unavailable"}
          </Text>
        )}
      {items.slice(0, limit).map((t) => (
        <View
          key={t.key}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginLeft: t.parentKey ? 18 : 0,
          }}
        >
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor:
                t.status === "on_hold"
                  ? "#ff9e89"
                  : t.status === "in_review"
                    ? "#d4b0fc"
                    : mint,
            }}
          />
          <View style={{ flex: 1 }}>
            <Action
              key={t.key}
              name={
                (t.parentKey ? t.parentKey + " → " : "") +
                t.key +
                " · " +
                t.title +
                "   /   " +
                t.status.replace(/_/g, " ")
              }
              disabled={locked}
              run={() => open(t.key)}
            />
          </View>
        </View>
      ))}
      {items.length > limit && (
        <Action name="Show more" run={() => more(limit + 8)} />
      )}
    </View>
  );
}
