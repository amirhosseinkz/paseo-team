import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const boardStatuses = [
  "backlog",
  "todo",
  "in_progress",
  "on_hold",
  "in_review",
  "done",
  "canceled",
] as const;
export type BoardStatus = (typeof boardStatuses)[number];
const status = z.enum(boardStatuses);
const projectId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\s\x00-\x1f\x7f]+$/);
export const boardPrefix = z.string().regex(/^[A-Z][A-Z0-9]{0,9}$/);
const key = z.string().regex(/^[A-Z][A-Z0-9]{0,9}-[1-9][0-9]{0,8}$/);
const text = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[^\0]*$/);
const stage = text(80).trim().min(1);
const title = text(200).trim().min(1);
const description = text(4000);
const body = text(2000).trim().min(1);
const task = z.object({
  parentKey: key.optional(),
  key,
  title,
  description,
  status,
  stage: stage.nullable(),
  updatedAt: z.iso.datetime(),
});
const comment = z.object({ body, createdAt: z.iso.datetime() });
export type BoardTask = z.infer<typeof task>;
export type BoardComment = z.infer<typeof comment>;

export const boardStages = z.array(stage).max(50);
export const boardList = defineRpc({
  name: "team.board.list",
  input: z.strictObject({ projectId }),
  output: z.discriminatedUnion("access", [
    z.strictObject({
      access: z.enum(["unlinked", "ambiguous"]),
      prefix: z.literal(""),
      tasks: z.tuple([]),
      stages: z.tuple([]),
      hasMore: z.literal(false),
    }),
    z.strictObject({
      access: z.enum(["readonly", "write"]),
      prefix: boardPrefix,
      tasks: z.array(task).max(100),
      stages: boardStages,
      hasMore: z.boolean(),
    }),
  ]),
});
export type BoardAccess = z.infer<typeof boardList.output>["access"];
export const boardCreate = defineRpc({
  name: "team.board.create",
  input: z.strictObject({
    projectId,
    title,
    description: description.optional(),
  }),
  output: task,
});
export const boardUpdate = defineRpc({
  name: "team.board.update",
  input: z
    .strictObject({
      projectId,
      key,
      updatedAt: z.iso.datetime(),
      status: status.optional(),
      stage: stage.nullable().optional(),
    })
    .refine((v) => v.status !== undefined || v.stage !== undefined),
  output: task,
});
export const boardShow = defineRpc({
  name: "team.board.show",
  input: z.strictObject({
    projectId,
    key,
    requireWrite: z.boolean().optional(),
  }),
  output: z.strictObject({
    task,
    comments: z.array(comment).max(10),
    pending: z.string().uuid().optional(),
    threads: z.array(z.string()).optional(),
    idea: z.boolean().optional(),
  }),
});
export const inboxNote = defineRpc({
  name: "team.board.inboxnote",
  input: z.strictObject({ projectId, key }),
  output: z.strictObject({ key, note: text(120).nullable() }),
});

const writerReview = z.strictObject({ projectId, key, updatedAt: z.iso.datetime() });
const writerScope = z.strictObject({ workspaceId: projectId, directory: text(4096).min(1) });
export const writerStatus = defineRpc({
  name: "team.board.writers",
  input: writerReview.extend({ ...writerScope.shape, body }),
  output: z.strictObject({
    state: z.enum(["stopped", "open", "pending", "unknown"]),
    submission: z.string().uuid().optional(),
  }),
});
export const boardComment = defineRpc({
  name: "team.board.comment",
  input: writerReview.extend({
    body,
    approval: writerScope.extend({
      submission: z.string().uuid(),
      independentWritersStopped: z.literal(true),
    }).optional(),
    approvedOwner: text(100).trim().min(1).regex(/^[^\r\n]+$/).optional(),
  }),
  output: z.strictObject({ ok: z.literal(true) }),
});

export const deskLinks = defineRpc({
  name: "team.board.links",
  input: z.strictObject({
    projectId,
    workspaceId: projectId,
    threadId: z.string().uuid(),
  }),
  output: z.array(z.object({ key, title, status, idea: z.boolean() })).max(8),
});
export const attachThread = defineRpc({
  name: "team.board.attach",
  input: deskLinks.input.extend({ key, updatedAt: z.iso.datetime(), verifyOnly: z.literal(true).optional() }),
  output: z.strictObject({ ok: z.literal(true) }),
});
export const capacity = defineRpc({
  name: "team.board.capacity",
  input: z.strictObject({ projectId }),
  output: z.array(
    z.object({
      provider: z.string(),
      remaining: z.number().min(0).max(100),
      reset: z.string().nullable(),
      at: z.string(),
      interval: z.number().int().positive().nullable(),
    }),
  ),
});
export type CapacityReport = z.infer<typeof capacity.output>[number];
export const quotaAlerts = defineRpc({
  name: "team.board.quota",
  input: z.strictObject({ projects: z.array(projectId).min(1).max(5000) }),
  output: capacity.output,
});
export const sessionMetrics = defineRpc({
  name: "team.board.metrics",
  input: deskLinks.input,
  output: z.object({
    inputTokens: z.number().nonnegative().optional(),
    outputTokens: z.number().nonnegative().optional(),
    totalCostUsd: z.number().nonnegative().optional(),
    contextWindowUsedTokens: z.number().nonnegative().optional(),
    contextWindowMaxTokens: z.number().positive().optional(),
  }),
});

const planBrief = z.strictObject({
  key,
  revision: z.number().int().positive(),
  step: z.number().int().positive(),
  goal: text(500).trim().min(1),
  title: text(500).trim().min(1),
  owner: text(500).trim().min(1),
  acceptance: text(500).trim().min(1),
  reviewer: text(500),
  skills: text(500),
  practice: text(1000),
  workspacePractice: text(500).optional(),
  prerequisites: z.array(z.strictObject({ key, updatedAt: z.iso.datetime() })).max(49),
});
export type PlanBrief = z.infer<typeof planBrief>;

export const startAssignment = defineRpc({
  name: "team.board.start",
  input: z.strictObject({
    projectId,
    workspaceId: projectId,
    directory: text(4096).min(1),
    task,
    provider: text(160).min(1),
    model: text(320).min(1),
    role: z.enum(["builder", "lead", "designer", "tester", "reviewer"]),
    plan: planBrief.optional(),
    preview: text(16000).min(1),
  }),
  output: z.strictObject({
    threadId: z.string().uuid(),
    state: z.enum(["linked", "unconfirmed", "status_pending"]),
  }),
});

export const checkoutStatus = defineRpc({
  name: "team.board.checkout",
  input: z.strictObject({
    projectId,
    workspaceId: projectId,
    directory: text(4096).min(1),
  }),
  output: z.strictObject({
    state: z.enum(["available", "reserved", "unknown", "locked"]),
    owner: z.strictObject({
      key,
      role: startAssignment.input.shape.role,
      session: z.string().regex(/^[0-9a-f]{8}$/i),
      reason: z.enum(["delivery", "background", "session"]),
    }).optional(),
  }),
});
export type CheckoutStatus = z.infer<typeof checkoutStatus.output>;

export const reviewContext = defineRpc({
  name: "team.board.review",
  input: writerReview.extend(writerScope.shape),
  output: z.strictObject({
    revision: z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/),
    sessions: z.array(z.strictObject({
      id: z.string().uuid(),
      model: text(96),
      reviewer: z.boolean(),
      readOnly: z.boolean(),
    })).max(50),
  }),
});
export type ReviewContext = z.infer<typeof reviewContext.output>;

const reviewLine = text(320).regex(/^[^\r\n\u2028\u2029]*$/);
export const releaseDecision = defineRpc({
  name: "team.board.decision",
  input: reviewContext.input.extend({
    draft: z.strictObject({
      writer: z.string().uuid(), reviewer: z.string().uuid(),
      independent: z.literal(true), resolved: z.literal(true),
      revision: reviewContext.output.shape.revision,
      goal: reviewLine, change: reviewLine, checks: reviewLine, evidence: reviewLine,
      finding: reviewLine, fix: reviewLine, recheck: reviewLine, limits: reviewLine,
      rollback: reviewLine, scope: reviewLine, maintenance: reviewLine,
    }),
    reviewed: body,
    approval: z.strictObject({ submission: z.string().uuid(), confirmed: z.literal(true) }).optional(),
  }),
  output: z.strictObject({
    state: z.enum(["preview", "recorded", "held"]),
    submission: z.string().uuid().optional(),
    body: body.optional(),
  }),
});

const stepId = z.number().int().positive();
const managedPlan = z.strictObject({
  revision: stepId, confirmed: z.literal(true), next: stepId,
  goal: planBrief.shape.goal, workspacePractice: text(500),
  steps: z.array(z.strictObject({
    id: stepId, after: z.array(stepId).max(49), boardKey: key,
    workspace: projectId, role: startAssignment.input.shape.role,
    provider: startAssignment.input.shape.provider, model: startAssignment.input.shape.model,
    ...planBrief.pick({ title: true, acceptance: true, owner: true, practice: true,
      skills: true, reviewer: true }).shape,
  })).min(1).max(50),
});
export const managed = defineRpc({
  name: "team.board.managed",
  input: z.strictObject({
    projectId, workspaceId: projectId, directory: text(4096).min(1),
    action: z.enum(["approve", "status", "pause", "resume", "stop"]),
    runId: z.string().uuid().optional(),
    scope: z.strictObject({ workerHandoff: z.boolean().optional(), plan: managedPlan, tasks: z.array(task).min(1).max(50) }).optional(),
  }),
  output: z.object({
    workerHandoff: z.boolean().optional(), runId: z.string().uuid().optional(), revision: z.number(), completed: z.number(),
    keys: z.array(key), state: z.enum(["idle","running","paused","held","stopped","complete"]),
    message: z.string(), threadId: z.string().optional(),
  }),
});
export type ManagedStatus = z.infer<typeof managed.output>;
