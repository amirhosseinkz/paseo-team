import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Text, View } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { managed, type ManagedStatus, type BoardTask } from "../shared/board";
import { assignment, providerMode } from "../shared/flow";
import { planForTask, reviewPlan, unsafeNote } from "../shared/plan";
import type { PlanEditor } from "./PlanEditor";

type Props = Pick<ComponentProps<typeof PlanEditor>, "plan" | "Button" | "theme"> & {
  tasks: BoardTask[]; writable: boolean; projectId: string; workspaceId: string; directory: string;
};

export function ManagedRun({ plan, tasks, writable, Button, theme, projectId, workspaceId, directory }: Props) {
  const call = useRpc(managed);
  const [status, show] = useState<ManagedStatus>();
  const [error, report] = useState("");
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const [details, toggleDetails] = useState(false);
  const target = { projectId, workspaceId, directory };
  const { ordered } = reviewPlan(plan);
  const linked = ordered.map(s => tasks.find(t => t.key === s.boardKey));
  const manual = ordered.find(s => providerMode(s.provider) === "manual");
  const eligible = ordered.some(s => providerMode(s.provider) === "handoff");
  const [requested, setHandoff] = useState(false);
  const workerHandoff = eligible && requested;
  useEffect(() => setHandoff(false), [plan, projectId, workspaceId, directory]);
  const approval = managed.input.safeParse({ ...target, action: "approve", runId: status?.runId,
    scope: { plan, tasks: linked, workerHandoff } });
  // Only the preview projects prerequisites as done. The host checks real
  // completion and fresh revisions before each dispatch.
  const scope = approval.success ? approval.data.scope : undefined;
  const previews = scope && writable ? ordered.map(step => {
    const task = scope.tasks.find(t => t.key === step.boardKey);
    const selected = scope.plan.steps.find(s => s.id === step.id);
    if (!task || task.status !== "todo" || !selected || selected.workspace !== workspaceId ||
        !selected.provider.trim() || selected.provider.includes("/") || !selected.model.trim()) return;
    const { brief } = planForTask(plan, task.key, scope.tasks.map(t => ({ ...t, status: "done" })));
    if (!brief) return;
    const prompt = assignment(task, selected.provider, selected.model, selected.role, brief, workerHandoff).prompt;
    if (prompt.length <= 16000 && !unsafeNote(prompt)) return prompt;
  }) : [];
  const ready = previews.length > 0 && previews.every(Boolean);
  const [expanded, expand] = useState<number>();
  async function request(action: "approve" | "pause" | "resume" | "stop" | "status") {
    const current = ++sequence.current;
    if (action !== "status") { setBusy(true); report(""); }
    try {
      const result = await call(action === "approve" && approval.success ? approval.data :
        { ...target, action, runId: status?.runId });
      if (current === sequence.current) {
        show(result);
        report("");
      }
    } catch {
      if (current === sequence.current) report("Could not verify this run. Refresh Tasks and check session delivery before proceeding.");
    } finally {
      if (current === sequence.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (busy) return;
    void request("status");
    const timer = setInterval(() => void request("status"), 15000);
    return () => clearInterval(timer);
  }, [busy, projectId, workspaceId, directory]);
  const ink = { color: theme.colors.foreground };
  const active = status && ["running","held","paused"].includes(status.state);
  if (!active && !plan.confirmed && !error && !status?.runId) return null;
  const c = theme.colors;
  const label = active ? "Queue progress" : "Managed execution";
  return <View style={{ gap: 12, padding: 16, borderRadius: 16, backgroundColor: c.surface1,
    borderWidth: 1, borderColor: c.border, minWidth: 0 }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
      <Text accessibilityRole="header" style={{ ...ink, fontSize: 19, fontWeight: "700" }}>{label}</Text>
      <Text style={{ ...ink, fontWeight: "600", padding: 8, borderRadius: 8, backgroundColor: c.surface0 }}>
        {active ? status.state : ready && manual ? "Manual only" : status?.runId ? status.state : ready ? "Ready for approval" : "Setup"}
      </Text>
    </View>
    {status?.runId && <>
      <Text accessibilityLiveRegion="polite" style={ink}>
        Revision {status.revision} · {status.state} · {status.completed}/{status.keys.length} steps complete{status.workerHandoff ? " · worker handoff enabled" : ""}
      </Text>
      <View style={{ height: 6, backgroundColor: c.border, borderRadius: 4 }}>
        <View style={{ height: 6, borderRadius: 4, backgroundColor: c.foreground,
          width: (100 * status.completed / Math.max(1, status.keys.length)) + "%" as `${number}%` }} />
      </View>
      <Text selectable style={ink}>{status.keys.join(" → ")}{"\n"}{status.message}</Text>
    </>}
    {!!error && <Text accessibilityRole="alert" style={ink}>{error}</Text>}
    {active && <Text style={ink}>Pause and stop block future starts. Sessions already starting or running continue.</Text>}
    <Button label={details ? "Hide execution rules" : "Execution rules"} expanded={details}
      action={() => toggleDetails(!details)} />
    {details && <Text selectable style={ink}>
      By default each session must close and its task reach Done before the next start. The queue checks low quota every minute.
      Missing or stale reports put the run on hold. Each window needs more than 10% remaining.
      Edits leave approved work unchanged. Restarting the plugin ends approval.
      {status?.threadId ? "\nSession · " + status.threadId : ""}
    </Text>}
    {!busy && status && (active ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {status.state === "running" ? <Button label="Pause" action={() => void request("pause")} /> :
        <Button label="Resume approved run" action={() => void request("resume")} />}
      <Button label="Stop queue" action={() => void request("stop")} />
    </View> : plan.confirmed && <>
      <Text selectable style={ink}>{workspaceId} · {directory}</Text>
      {!ready && <Text style={ink}>Link each step to a Ready task. Specify this workspace ID, role, provider and model.
        For independent review, add a reviewer step after the work with a different recognized provider.</Text>}
      {ready && manual && <Text style={ink}>Step {manual.id} requires manual execution in native Paseo. This plan cannot start.</Text>}
      {ready && !manual && <>
        <Text style={ink}>Review each prompt before approving. Sessions run in order and may incur provider charges.</Text>
        {eligible && <Button label={workerHandoff ? "Disable worker handoff" : "Enable worker handoff"}
          selected={workerHandoff} action={() => { expand(undefined); setHandoff(!workerHandoff); }} />}
        {workerHandoff && <Text style={ink}>An idle Codex Second worker’s explicit signal and self-reported evidence can release the checkout for the next step. Tasks stay open. Do not resume earlier sessions during the run.</Text>}
        {ordered.map((s,i) => <View key={s.id} style={{ gap: 6, borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: 10 }}>
          <Text style={{ ...ink, fontWeight: "700" }}>{s.boardKey} · {linked[i]?.title}</Text>
          <Text style={ink}>{s.role} · {s.provider}/{s.model}{"\n"}{linked[i]?.updatedAt}</Text>
          {(!workerHandoff || providerMode(s.provider) !== "handoff") && <Text style={ink}>Requires Done and a closed session.</Text>}
          <Button label={(expanded === s.id ? "Hide prompt " : "Review prompt ") + s.boardKey}
            action={() => expand(expanded === s.id ? undefined : s.id)} />
          {expanded === s.id && <Text selectable style={ink}>{previews[i]}</Text>}
        </View>)}
        <Button primary label={"Approve and run revision " + plan.revision + " · " + ordered.length + (ordered.length === 1 ? " task" : " tasks")}
          action={() => void request("approve")} />
      </>}
    </>)}
  </View>;
}
