import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { playbooks } from "../shared/flow";
import { newStep, revise, confirmPlan, reviewPlan, type Plan, type Step } from "../shared/plan";

type Props = {
  plan: Plan;
  save: (plan: Plan) => void;
  theme: PluginScreenProps["theme"];
  Button: React.ComponentType<{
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

export function PlanEditor({ plan, save, theme, Button }: Props) {
  const c = theme.colors;
  const [open, show] = useState(false);
  const [active, choose] = useState(plan.steps[0]?.id);
  const [attempted, check] = useState(false);
  const [focus, mark] = useState("");
  const step = plan.steps.find(s => s.id === active) ?? plan.steps[0];
  const review = reviewPlan(plan);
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
          accessibilityLabel={label}
          value={value}
          onChangeText={change}
          onFocus={() => mark(label)}
          onBlur={() => mark("")}
          multiline={label === "Practice instructions" || label === "Plan goal" || label === "Acceptance check"}
          maxLength={500}
          style={{ ...ink, backgroundColor: c.surface0, padding: 10, minHeight: 46,
            borderRadius: 8, borderWidth: 2, borderColor: focus === label ? c.foreground : c.border }}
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
        <View style={{ backgroundColor: c.surface1, borderRadius: 14, padding: 14, gap: 12 }}>
          <Text accessibilityRole="header" style={heading}>Team plan</Text>
          <Text style={ink}>
            This plan stays in this screen session. Confirmation saves a local revision without creating tasks or starting agents.
          </Text>
          {plan.confirmed ? (
            <>
              <Text selectable style={heading}>{plan.goal}</Text>
              <Text style={ink}>Dependency order</Text>
              {review.ordered.map(s => (
                <View key={s.id} style={{ borderLeftWidth: 4, borderColor: c.accent, paddingLeft: 12, gap: 4 }}>
                  <Text style={heading}>Step {s.id} · {s.title}</Text>
                  <Text style={ink}>{s.after.length ? "After " + s.after.map(id => "step " + id).join(", ") : "No prerequisites"}</Text>
                  <Text style={ink}>Practice · {s.practice || "Default workspace practice"}</Text>
                  {fields.slice(1).map(([key, label]) => (
                    <Text key={key} selectable style={ink}>{label} · {s[key].trim() || "Unknown"}</Text>
                  ))}
                </View>
              ))}
              <Button label="Edit plan" action={() => { check(false); save(revise(plan, {})); }} />
            </>
          ) : (
            <>
              {field("Plan goal", plan.goal, goal => save(revise(plan, { goal })))}
              <View style={row}>
                {plan.steps.map(s => (
                  <Button key={s.id} label={"Step " + s.id} selected={step.id === s.id} action={() => choose(s.id)} />
                ))}
                {plan.steps.length < 50 && (
                  <Button label="Add step" action={() => {
                    choose(plan.next);
                    save(revise(plan, { next: plan.next + 1, steps: [...plan.steps, newStep(plan.next)] }));
                  }} />
                )}
              </View>
              <Text style={ink}>Each step needs a title, owner and acceptance check. Other blanks appear as unknown.</Text>
              {fields.map(([key, label]) => field(label, step[key], text => patch({ [key]: text })))}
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
                    <Text style={ink}>Remove dependencies on this step before deleting it.</Text>
                  ) : (
                    <Button label={"Remove step " + step.id} action={() => {
                      const steps = plan.steps.filter(s => s.id !== step.id);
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
                if (!review.errors.length) save(confirmPlan(plan));
              }} />
            </>
          )}
        </View>
      )}
    </View>
  );
}
