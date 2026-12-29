import type { BoardTask, ReviewContext } from "./board";
import { unsafeNote } from "./plan";

export const reviewFields = [
  ["revision", "Tested commit"],
  ["goal", "Batch goal"],
  ["change", "Change summary"],
  ["checks", "Checks and results"],
  ["evidence", "Evidence reference"],
  ["finding", "Finding, severity and location"],
  ["fix", "Suggested fix and resolution"],
  ["recheck", "Independent recheck"],
  ["limits", "Unverified scope"],
  ["scope", "Supported release scope"],
  ["maintenance", "Maintenance owner and follow-up"],
  ["rollback", "Rollback plan"],
] as const;
export type Review = Record<(typeof reviewFields)[number][0], string> & {
  writer: string;
  reviewer: string;
  independent: boolean;
  resolved: boolean;
};

export function assess(task: BoardTask, context: ReviewContext, draft: Review) {
  const issues: string[] = [];
  const writer = context.sessions.find(s => s.id === draft.writer);
  const reviewer = context.sessions.find(s => s.id === draft.reviewer);
  if (!writer || writer.reviewer) issues.push("Select a linked writer.");
  if (!reviewer?.reviewer || !reviewer.readOnly || draft.writer === draft.reviewer)
    issues.push("Choose a different linked reviewer in a verified read-only mode.");
  if ([writer, reviewer].some(s => !s?.model || s.model === "Unknown"))
    issues.push("Both models must be reported.");
  if (!draft.independent) issues.push("Confirm that the reviewer did not author the changes.");
  if (draft.revision.trim() !== context.revision) issues.push("Tested commit differs from workspace HEAD.");
  if (!draft.resolved) issues.push("Resolve findings and complete the independent recheck.");
  for (const [key, label] of reviewFields)
    if (!draft[key].trim() && !["finding", "fix"].includes(key))
      issues.push(label + " is required.");
  if (!!draft.finding.trim() !== !!draft.fix.trim()) issues.push("Pair the finding with its resolution.");
  const lines = [
    task.key + " · Readiness review",
    "Task revision · " + task.updatedAt,
    "Writer · " + draft.writer + " · " + writer?.model,
    "Reviewer · " + draft.reviewer + " · " + reviewer?.model,
    ...reviewFields.map(([key, label]) => label + " · " + (draft[key].trim() || "None")),
    "Independent review confirmed by operator. No deployment authorized.",
  ];
  const body = lines.join("\n");
  if (reviewFields.some(([key]) => key !== "revision" &&
      (unsafeNote(draft[key]) || /[\r\n\u2028\u2029]|\b(?:raw transcript|system prompt|user prompt)\b/i.test(draft[key]))) ||
      /(?:^|\s)(?:[A-Za-z]:[\\/]|\/|~\/)|\S+@\S+\.\S+|https?:\/\//m.test(body))
    issues.push("Remove credentials, links, private paths and account details.");
  if (body.length > 2000) issues.push("Shorten the evidence to fit a 2,000-character note.");
  return { issues, body: issues.length ? "" : body };
}
