import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Text, View } from "react-native";
import { useRpc } from "@getpaseo/plugin/client";
import { managed, type ManagedStatus, type BoardTask } from "../shared/board";
import { reviewPlan } from "../shared/plan";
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
  const ready = writable && approval.success && linked.every(t => t?.status === "todo") &&
    ordered.every(s => s.workspace === workspaceId);
  async function request(action: "approve" | "pause" | "resume" | "stop" | "status") {
    const current = ++sequence.current;
    if (action !== "status") { setBusy(true); report(""); }
    try {
      const result = await call(action === "approve" && approval.success ? approval.data :
        { ...target, action, runId: status?.runId });
      if (current === sequence.current) {
        show(result);
        if (action !== "status") report("");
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
  return <View style={{ gap: 8 }}>
    <Text style={ink}>Managed execution · {workspaceId}</Text>
    {status?.runId && <Text accessibilityLiveRegion="polite" style={ink}>
      Revision {status.revision} · {status.state} · {status.completed}/{status.keys.length} done
      {"\n"}{status.keys.join(" → ")} · {status.message} {status.threadId}
    </Text>}
    <Text style={ink}>Pause and stop prevent future starts. Sessions already starting or running continue.
      Edits do not change an approved run. Server restart ends approval.</Text>
    {!!error && <Text style={ink}>{error}</Text>}
    {!busy && status && (active ? <View style={{ flexDirection: "row", gap: 8 }}>
      {status.state === "running" ? <Button label="Pause" action={() => void request("pause")} /> :
        <Button label="Resume approved run" action={() => void request("resume")} />}
      <Button label="Stop queue" action={() => void request("stop")} />
    </View> : plan.confirmed && <>
      <Text style={ink}>Link each step to a Ready task and specify this workspace ID, role, provider and model.
        For independent review add a reviewer step depending on the work with a different recognized provider. Provider charges may apply.
        Each session must close and its task reach Done before the next start.</Text>
      {ready && <>
        {ordered.map((s,i) => <Text key={s.id} style={ink}>{s.boardKey} · {s.role} · {s.provider}/{s.model}
          {"\n"}{linked[i]?.title} · {linked[i]?.updatedAt}{"\n"}{linked[i]?.description}</Text>)}
        <Button label={"Approve and run revision " + plan.revision + " · " + ordered.length + " tasks"}
          action={() => void request("approve")} />
      </>}
    </>)}
  </View>;
}
