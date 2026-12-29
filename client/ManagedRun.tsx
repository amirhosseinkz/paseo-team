import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Text, View } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { managed, type ManagedStatus, type BoardTask } from "../shared/board";
import { assignment } from "../shared/flow";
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
  const target = { projectId, workspaceId, directory };
  const { ordered } = reviewPlan(plan);
  const linked = ordered.map(s => tasks.find(t => t.key === s.boardKey));
  const approval = managed.input.safeParse({ ...target, action: "approve", runId: status?.runId,
    scope: { plan, tasks: linked } });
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
    const prompt = assignment(task, selected.provider, selected.model, selected.role, brief).prompt;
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
  return <View style={{ gap: 12, padding: 14, borderRadius: 14, backgroundColor: theme.colors.surface1 }}>
    <Text accessibilityRole="header" style={{ ...ink, fontSize: 18, fontWeight: "700" }}>Managed execution</Text>
    <Text selectable style={ink}>{workspaceId} · {directory}</Text>
    {status?.runId && <Text accessibilityLiveRegion="polite" style={ink}>
      Revision {status.revision} · {status.state} · {status.completed}/{status.keys.length} done
      {"\n"}{status.keys.join(" → ")} · {status.message} {status.threadId}
    </Text>}
    <Text style={ink}>Pause and stop prevent future starts. Sessions already starting or running continue.
      Edits do not change an approved run. Server restart ends approval.</Text>
    {!!error && <Text style={ink}>{error}</Text>}
    {!busy && status && (active ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {status.state === "running" ? <Button label="Pause" action={() => void request("pause")} /> :
        <Button label="Resume approved run" action={() => void request("resume")} />}
      <Button label="Stop queue" action={() => void request("stop")} />
    </View> : plan.confirmed && <>
      <Text style={ink}>Link each step to a Ready task and specify this workspace ID, role, provider and model.
        For independent review add a reviewer step depending on the work with a different recognized provider. Provider charges may apply.
        Each session must close and its task reach Done before the next start.</Text>
      {ready && <>
        <Text style={ink}>Each start needs a fresh quota report with more than 10% left in every window. At or below that reserve the queue checks again once a minute. Missing reports put the run on hold.</Text>
        {ordered.map((s,i) => <View key={s.id} style={{ gap: 6, borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: 10 }}>
          <Text style={{ ...ink, fontWeight: "700" }}>{s.boardKey} · {linked[i]?.title}</Text>
          <Text style={ink}>{s.role} · {s.provider}/{s.model}{"\n"}{linked[i]?.updatedAt}</Text>
          <Button label={(expanded === s.id ? "Hide prompt " : "Review prompt ") + s.boardKey}
            action={() => expand(expanded === s.id ? undefined : s.id)} />
          {expanded === s.id && <Text selectable style={ink}>{previews[i]}</Text>}
        </View>)}
        <Button label={"Approve and run revision " + plan.revision + " · " + ordered.length + (ordered.length === 1 ? " task" : " tasks")}
          action={() => void request("approve")} />
      </>}
    </>)}
  </View>;
}
