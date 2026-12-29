import { useLayoutEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { playbooks } from "../shared/flow";
import { nextStepId, repairStepIds, newStep, revise, confirmPlan, reviewPlan, type Plan, type Step } from "../shared/plan";
import { chrome } from "./visual";

type Props = {
  projectPractice?: string;
  plan: Plan;
  save: (plan: Plan) => void;
  theme: PluginScreenProps["theme"];
  Button: React.ComponentType<{
    controlRef?: React.Ref<View>;
    label: string;
    action: () => void;
    selected?: boolean;
    primary?: boolean;
    expanded?: boolean;
  }>;
};

const row = { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 } as const;
const fields = [
  ["title", "Task title"], ["owner", "Owner"], ["acceptance", "Acceptance check"],
  ["boardKey", "Board task key"], ["reviewer", "Reviewer"], ["skills", "Required skills"], ["role", "Proposed role"],
  ["workspace", "Workspace"], ["provider", "Provider"], ["model", "Model"],
] as const;

export function PlanEditor({ projectPractice, plan, save, theme, Button }: Props) {
  const c = theme.colors;
  const [open, show] = useState(false);
  const [active, choose] = useState(plan.steps[0]?.id);
  const [attempted, check] = useState(false);
  const [focus, mark] = useState("");
  const step = plan.steps.find(s => s.id === active) ?? plan.steps[0];
  const inputs = useRef(new Map<string, TextInput>());
  const edit = useRef<View>(null);
  const [destination, moveFocus] = useState("");
  useLayoutEffect(() => {
    if (!destination) return;
    const target = destination === "Edit plan" ? edit.current : inputs.current.get(destination);
    target?.focus();
    moveFocus("");
  }, [destination]);
  const review = reviewPlan(plan);
  const repaired = repairStepIds(plan);
  if (!step) return <Button label="Add first step" action={() =>
    save(revise(plan, { steps: [newStep(plan.next)], next: plan.next + 1 }))} />;
  const ink = { color: c.foreground, lineHeight: 21 };
  const heading = { ...ink, fontWeight: "700", fontSize: 17 } as const;
  function patch(changes: Partial<Step>) {
    save(revise(plan, { steps: plan.steps.map(s => s.id === step.id ? { ...s, ...changes } : s) }));
  }
  function field(label: string, value: string, change: (text: string) => void) {
    return (
      <View key={label} style={{ gap: 4 }}>
        <Text style={{ color: c.foreground, fontWeight: "600" }}>{label}</Text>
        <TextInput
          ref={node => {
            if (node) inputs.current.set(label, node);
            else inputs.current.delete(label);
          }}
          accessibilityLabel={label}
          value={value}
          onChangeText={change}
          onFocus={() => mark(label)}
          onBlur={() => mark("")}
          multiline={label === "Project instructions" || label === "Practice instructions" || label === "Plan goal" || label === "Acceptance check"}
          maxLength={500}
          style={{ ...ink, backgroundColor: c.surface0, padding: 12, minHeight: 46,
            borderRadius: 10, borderWidth: 2, borderColor: focus === label ? c.foreground : c.border, maxWidth: "100%" }}
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={row}>
        <Button label={open ? "Hide plan" : "Plan work"} expanded={open} action={() => show(!open)} />
        {!!plan.revision && (
          <Text style={ink}>{plan.confirmed ? "Confirmed revision " + plan.revision : "Unconfirmed changes"}</Text>
        )}
      </View>
      {open && (
        <View style={{ backgroundColor: c.surface1, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: c.border, minWidth: 0 }}>
          <Text accessibilityRole="header" style={heading}>Team plan</Text>
          <Text style={ink}>
            Local to this screen. Confirming a plan never creates tasks or starts agents.
          </Text>
          {plan.confirmed ? (
            <>
              <View style={{ ...row, justifyContent: "space-between" }}>
                <Text selectable style={{ ...heading, fontSize: 21, lineHeight: 27, flexShrink: 1 }}>{plan.goal}</Text>
                <Button controlRef={edit} label="Edit plan" action={() => { moveFocus("Plan goal"); check(false); save(revise(plan, {})); }} />
              </View>
              <Text style={{ color: c.foregroundMuted, fontWeight: "700" }}>Dependency order</Text>
              {!!plan.workspacePractice.trim() && <Text selectable style={ink}>Project instructions · {plan.workspacePractice.trim()}</Text>}
              {review.errors.map(issue => (
                <Text key={issue} accessibilityRole="alert" style={ink}>{issue}</Text>
              ))}
              {review.ordered.map(s => {
                const missing = fields.filter(([key]) => !s[key].trim()).map(([,label]) => label.toLowerCase());
                const target = [s.role, s.provider, s.model, s.workspace].filter(value => value.trim()).join(" · ");
                const column = { flexGrow: 1, flexBasis: 250, minWidth: 0, gap: 5 };
                return (
                  <View key={s.id} style={{
                    borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12,
                    backgroundColor: c.surface0, minWidth: 0,
                    flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 12,
                  }}>
                    <View style={column}>
                      <View style={row}>
                        <Text style={{ backgroundColor: chrome.navy, color: chrome.mint,
                          fontWeight: "700", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
                          Step {s.id}
                        </Text>
                        {!!s.boardKey && <Text style={{ ...ink, fontWeight: "600" }}>{s.boardKey}</Text>}
                      </View>
                      <Text accessibilityRole="header" style={heading}>{s.title}</Text>
                      <Text style={{ color: c.foregroundMuted }}>{s.after.length
                        ? "After " + s.after.map(id => "step " + id).join(", ") : "No prerequisites"}</Text>
                    </View>
                    <View style={column}>
                      <Text style={{ ...ink, fontWeight: "700" }}>Owner · {s.owner}</Text>
                      {!!s.reviewer && <Text style={ink}>Reviewer · {s.reviewer}</Text>}
                      {!!target && <Text style={ink}>{target}</Text>}
                      {!!s.skills && <Text style={ink}>Skills · {s.skills}</Text>}
                      {!!missing.length && (
                        <Text style={{ color: c.foregroundMuted, lineHeight: 19 }}>Unknown · {missing.join(", ")}</Text>
                      )}
                    </View>
                    <View style={column}>
                      <Text style={{ ...ink, fontWeight: "700" }}>Acceptance check</Text>
                      <Text selectable style={ink}>{s.acceptance}</Text>
                      <Text style={{ color: c.foregroundMuted, lineHeight: 19 }}>
                        {s.practice || "Default workspace practice"}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </>
          ) : repaired !== plan ? (
            <View style={{ gap: 8 }}>
              <Text accessibilityRole="alert" style={ink}>Invalid or repeated step numbers. Repair preserves step details. Choose prerequisites again for ambiguous references before confirming.</Text>
              <Button label="Repair step numbers" action={() => { save(repaired); moveFocus("Plan goal"); }} />
            </View>
          ) : (
            <>
              {field("Plan goal", plan.goal, goal => save(revise(plan, { goal })))}
              {field("Project instructions", plan.workspacePractice, workspacePractice =>
                save(revise(plan, { workspacePractice })))}
              <Text style={ink}>Optional for every step. Confirmed instructions can be reused in this project while Team Kit stays open.</Text>
              {!!projectPractice && !plan.workspacePractice && (
                <View style={row}>
                  <Button label="Use last project instructions" action={() =>
                    save(revise(plan, { workspacePractice: projectPractice }))} />
                </View>
              )}
              <View style={row}>
                {plan.steps.map(s => (
                  <Button key={s.id} label={"Step " + s.id} selected={step.id === s.id} action={() => choose(s.id)} />
                ))}
                {plan.steps.length < 50 && (
                  <Button label="Add step" action={() => {
                    moveFocus("Task title");
                    const id = nextStepId(plan);
                    choose(id);
                    save(revise(plan, { next: id + 1, steps: [...plan.steps, newStep(id)] }));
                  }} />
                )}
              </View>
              <Text style={ink}>Each step needs a title, owner and acceptance check. Other blanks appear as unknown.</Text>
              <View style={{ ...row, alignItems: "flex-start", gap: 12 }}>
                {fields.map(([key, label]) => (
                  <View key={key} style={{ flexGrow: 1, flexBasis: 220, minWidth: 0 }}>
                    {field(label, step[key], text => patch({ [key]: text }))}
                  </View>
                ))}
              </View>
              <Text style={ink}>
                To include this step in a preview, enter an existing task key and open that task after confirmation. Use the same workspace, role, provider and model when assigning.
              </Text>
              <Text style={heading}>Team practice · v1</Text>
              <Text style={ink}>Choose a starting point or write instructions. Practices guide the prompt and grant no permissions.</Text>
              <View style={row}>
                {playbooks.map(book => (
                  <Button key={book.name} label={"Use " + book.name}
                    action={() => patch({ practice: book.brief })} />
                ))}
              </View>
              {field("Practice instructions", step.practice, practice => patch({ practice }))}
              {step.after.includes(step.id) && (
                <Button label="Clear self dependency" action={() =>
                  patch({ after: step.after.filter(id => id !== step.id) })} />
              )}
              {step.after.some(id => !plan.steps.some(s => s.id === id)) && (
                <Button label="Clear missing prerequisites" action={() =>
                  patch({ after: step.after.filter(id => plan.steps.some(s => s.id === id)) })} />
              )}
              {plan.steps.length > 1 && (
                <>
                  <Text style={heading}>What must finish first?</Text>
                  <View style={row}>
                    {plan.steps.filter(s => s.id !== step.id).map(s => {
                      const on = step.after.includes(s.id);
                      return <Button key={s.id} label={"After step " + s.id} selected={on}
                        action={() => patch({ after: on ? step.after.filter(id => id !== s.id) : [...step.after, s.id] })} />;
                    })}
                  </View>
                  {plan.steps.some(s => s.after.includes(step.id)) ? (
                    <View style={{ gap: 6 }}>
                      <Text style={ink}>To remove step {step.id}, clear its prerequisite on the dependent steps first.</Text>
                      <View style={row}>
                        {plan.steps.filter(s => s.after.includes(step.id)).map(s => (
                          <Button key={s.id} label={"Go to step " + s.id} action={() => { choose(s.id); moveFocus("Task title"); }} />
                        ))}
                      </View>
                    </View>
                  ) : (
                    <Button label={"Remove step " + step.id} action={() => {
                      const steps = plan.steps.filter(s => s !== step);
                      moveFocus("Task title");
                      choose(steps[0].id);
                      save(revise(plan, { steps }));
                    }} />
                  )}
                </>
              )}
              {attempted && !!review.errors.length && (
                <Text accessibilityRole="alert" style={ink}>{review.errors.join("\n")}</Text>
              )}
              <Button primary label="Confirm plan" action={() => {
                check(true);
                if (!review.errors.length) {
                  moveFocus("Edit plan");
                  save(confirmPlan(plan));
                  return;
                }
                if (!plan.goal.trim()) return moveFocus("Plan goal");
                for (const item of plan.steps) {
                  const missing = fields.find(([key]) =>
                    (key === "title" || key === "owner" || key === "acceptance") && !item[key].trim());
                  if (missing) {
                    choose(item.id);
                    moveFocus(missing[1]);
                    break;
                  }
                }
              }} />
            </>
          )}
        </View>
      )}
    </View>
  );
}
