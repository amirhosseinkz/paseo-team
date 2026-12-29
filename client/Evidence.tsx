import { useLayoutEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useRpc, type PluginScreenProps } from "@getpaseo/plugin/client";
import { releaseDecision, reviewContext, type BoardTask, type ReviewContext } from "../shared/board";
import { assess, reviewFields, type Review } from "../shared/review";

const empty: Review = {
  goal: "", scope: "", maintenance: "", revision: "", change: "", checks: "", evidence: "", finding: "", fix: "",
  recheck: "", limits: "", rollback: "", writer: "", reviewer: "",
  independent: false, resolved: false,
};
const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;

export function Evidence({ task, projectId, workspaceId, directory, theme, disabled, Button }: {
  task: BoardTask;
  projectId: string;
  workspaceId: string;
  directory: string;
  theme: PluginScreenProps["theme"];
  disabled: boolean;
  Button: React.ComponentType<{
    label: string;
    action: () => void;
    selected?: boolean;
    disabled?: boolean;
    expanded?: boolean;
  }>;
}) {
  const c = theme.colors;
  const decide = useRpc(releaseDecision);
  const [proposal, propose] = useState<{ submission: string; body: string }>();
  const get = useRpc(reviewContext);
  const [context, setContext] = useState<ReviewContext>();
  const [open, show] = useState(false);
  const [draft, setDraft] = useState(empty);
  const [focus, mark] = useState("");
  const [busy, wait] = useState(false);
  const [message, notify] = useState("");
  const [record, preview] = useState("");
  const seq = useRef(0);
  useLayoutEffect(() => {
    if (!disabled) return;
    // Invalidate even a pending response. Retain typed evidence for rechecking.
    seq.current++;
    wait(false);
    propose(undefined);
    preview("");
    setDraft(previous => ({ ...previous, independent: false, resolved: false }));
    notify("Review paused. Recheck the evidence when the task is available.");
  }, [disabled]);
  const ink = { color: c.foreground, lineHeight: 21 };
  const locked = disabled || busy;
  function edit(changes: Partial<Review>) {
    propose(undefined);
    preview("");
    notify("");
    setDraft({ ...draft, independent: false, resolved: false, ...changes });
  }
  async function decision(confirm: boolean) {
    if (locked || !record || !draft.independent || !draft.resolved || (confirm && !proposal)) return;
    const n = ++seq.current;
    wait(true);
    notify("Rechecking the release evidence…");
    try {
      const result = await decide({
        projectId, workspaceId, directory, key: task.key, updatedAt: task.updatedAt,
        draft: { ...draft, revision: draft.revision.trim(), independent: true, resolved: true },
        reviewed: record,
        approval: confirm && proposal ? { submission: proposal.submission, confirmed: true } : undefined,
      });
      if (n !== seq.current) return;
      if (!confirm && result.state === "preview" && result.body && result.submission) {
        propose({ body: result.body, submission: result.submission });
        notify("Proposed comment only. Check the exact scope and revision before approving.");
      } else {
        edit({});
        notify(result.state === "recorded"
          ? "Decision recorded in Tasks. No deployment was run."
          : "Decision held. Check the original task history with the host operator.");
      }
    } catch {
      if (n === seq.current) {
        edit({});
        notify(confirm ? "Decision unconfirmed. Check Tasks before taking any further action."
          : "Decision held. Recheck the revision, linked sessions and report length.");
      }
    } finally {
      if (n === seq.current) wait(false);
    }
  }
  async function load(validate: boolean) {
    const n = ++seq.current;
    wait(true);
    propose(undefined);
    preview("");
    notify("Checking workspace revision and linked sessions…");
    try {
      const current = await get({ projectId, workspaceId, directory, key: task.key, updatedAt: task.updatedAt });
      if (n !== seq.current) return;
      setContext(current);
      if (!validate) { notify(""); return; }
      if (!context || context.revision !== current.revision ||
          [draft.writer, draft.reviewer].some(id =>
            JSON.stringify(context.sessions.find(s => s.id === id)) !==
            JSON.stringify(current.sessions.find(s => s.id === id)))) {
        edit({});
        notify("Workspace or review context changed. Check the evidence again.");
        return;
      }
      const result = assess(task, current, draft);
      notify(result.issues.join("\n"));
      preview(result.body);
    } catch {
      if (n === seq.current) {
        setContext(undefined);
        edit({});
        notify("Review held. Check the linked project, task revision and Git checkout.");
      }
    } finally {
      if (n === seq.current) wait(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={row}>
        <Button label={open ? "Hide evidence" : "Review evidence"} expanded={open}
          disabled={locked} action={() => {
            show(!open);
            edit({});
            if (!open) void load(false);
          }} />
      </View>
      {open && (
        <View style={{ gap: 12, minWidth: 0, padding: 14, borderRadius: 14, backgroundColor: c.surface1, borderWidth: 1, borderColor: c.border }}>
          <Text style={{ ...ink, lineHeight: 21 }}>
            This local review clears when you close the task. Use a clean checkout and confirm the tested commit independently. Keep private details out of shared evidence.
          </Text>
          {context && (
            <>
              <Text selectable style={ink}>Workspace HEAD · {context.revision}</Text>
              {(["writer", "reviewer"] as const).map(kind => {
                const options = context.sessions.filter(s => s.reviewer === (kind === "reviewer"));
                return (
                  <View key={kind} style={{ gap: 6 }}>
                    <Text style={{ ...ink, fontWeight: "700" }}>{kind === "writer" ? "Linked writer" : "Independent reviewer"}</Text>
                    {!options.length && <Text style={ink}>No linked {kind} available.</Text>}
                    <View style={row}>
                      {options.map(s => (
                        <Button key={s.id}
                          label={s.model + " · " + s.id.slice(0, 8) +
                            (s.reviewer && !s.readOnly ? " · mode unverified" : "")}
                          selected={draft[kind] === s.id} disabled={locked || (s.reviewer && !s.readOnly)}
                          action={() => edit({ [kind]: s.id })} />
                      ))}
                    </View>
                  </View>
                );
              })}
              {reviewFields.map(([key, label]) => (
                <View key={key} style={{ gap: 4 }}>
                  <Text style={ink}>{label}</Text>
                  <TextInput value={draft[key]} accessibilityLabel={label}
                    maxLength={key === "revision" ? 64 : 320} editable={!locked}
                    onChangeText={value => edit({ [key]: value })}
                    onFocus={() => mark(key)} onBlur={() => mark("")}
                    style={{ ...ink, lineHeight: 21, minHeight: 46, padding: 12, borderRadius: 10, borderWidth: 2,
                      backgroundColor: c.surface0, borderColor: focus === key ? c.foreground : c.border }} />
                </View>
              ))}
              <View style={row}>
                <Button label="Reviewer did not author changes" selected={draft.independent}
                  disabled={locked} action={() => edit({ independent: !draft.independent, resolved: draft.resolved })} />
                <Button label="All findings resolved and rechecked" selected={draft.resolved}
                  disabled={locked} action={() => edit({ resolved: !draft.resolved, independent: draft.independent })} />
                <Button label="Check evidence" disabled={locked} action={() => void load(true)} />
              </View>
            </>
          )}
          {!!message && <Text accessibilityLiveRegion="polite" style={ink}>{message}</Text>}
          {!!record && !disabled && (
            <View style={{ gap: 10 }}>
              <Text selectable style={ink}>{proposal?.body ?? record}</Text>
              {proposal ? (
                <>
                  <Text style={ink}>Approval posts this comment to Tasks. It cannot deploy code.</Text>
                  <View style={row}>
                    <Button label="Cancel decision" disabled={locked} action={() => { propose(undefined); notify(""); }} />
                    <Button label="Approve scope and post decision" disabled={locked} action={() => void decision(true)} />
                  </View>
                </>
              ) : (
                <View style={row}>
                  <Button label="Preview release decision" disabled={locked} action={() => void decision(false)} />
                </View>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
