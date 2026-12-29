import { useState, useSyncExternalStore } from "react";
export const defineRpc = (x) => x;
export const useHosts = () => {
  const [online, toggle] = useState(true);
  window.toggle = toggle;
  return [{ serverId: "h", status: online ? "online" : "offline" }];
};
export { ScrollView } from "react-native";
const workspace = {
  id: "w",
  hostId: "h",
  projectId: "project",
  key: "w",
  name: "Main",
  projectDisplayName: "Studio",
  directory: "/tmp",
  branch: "main",
};
const list = [
  workspace,
  { ...workspace, id: "b", key: "b", branch: "beta", name: "Staging" },
  {
    ...workspace,
    id: "c",
    key: "c",
    projectId: "other",
    projectDisplayName: "Personal",
    name: window.inboxCase ? "Main" : "Personal",
    branch: "",
  },
];
if (window.inboxCase) {
  list.push(
    {
      ...workspace,
      id: "archived",
      key: "archived",
      archivingAt: new Date().toISOString(),
    },
    { ...workspace, id: "unlinked", key: "unlinked", projectId: null },
    {
      ...workspace,
      id: "d",
      key: "d",
      projectId: "studio-b",
      projectDisplayName: "Studio",
      name: "Side",
      branch: "side",
    },
  );
}
export const useWorkspaces = ({ where, groupBy }) => {
  const items = (window.single ? [workspace] : list).filter(where);
  if (!groupBy) return items;
  return [...new Set(items.map((w) => w.projectId))].map((id) => ({
    ...groupBy(items.find((w) => w.projectId === id)),
    items: items.filter((w) => w.projectId === id),
  }));
};
export function useWorkspace(w) {
  const moved = useSyncExternalStore(subscribe, () => window.moved === w.id);
  return moved ? { ...w, projectId: "moved" } : w;
}
window.moveWorkspace = (id) => {
  window.moved = id;
  for (const listener of listeners) listener();
};
// A single snapshot change reaches every subscriber without replacing refs.
const listeners = new Set();
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
window.updateSession = (changes) => {
  window.liveSnapshot = { ...window.liveSnapshot, ...changes };
  for (const listener of listeners) listener();
};
export function useAgent(ref) {
  return useSyncExternalStore(subscribe, () =>
    window.liveSnapshot && ref?.id === window.liveId
      ? window.liveSnapshot
      : ref,
  );
}
export const useAgents = ({ where }) =>
  window.liveCase
    ? where(window.liveSnapshot)
      ? window.refs
      : []
    : window.refs.filter(where);
const api = {
  providers: {
    waitForReady: async () => ({
      entries: [
        {
          provider: "demo",
          status: "ready",
          models: [{ id: "m", label: "Model M" }],
        },
      ],
    }),
  },
  workspaces: {
    ref: () => ({
      agents: {
        create: async () => {
          window.started++;
          return { id: "new" };
        },
      },
    }),
  },
};
export const usePaseo = () => api;
const tasks = [
  "Office layout",
  "Thread links",
  "Mobile checks",
  "New assignment",
].map((title, i) => ({
  key: "DEMO-" + (i + 1),
  title,
  parentKey: [undefined, "DEMO-1", "DEMO-2", "DEMO-1"][i],
  status: ["in_progress", "in_review", "done", "todo"][i],
  description: "Test example",
  updatedAt: new Date().toISOString(),
  stage: null,
}));
if (window.invalidEdges) {
  tasks[0].parentKey = "DEMO-99";
  tasks[1].parentKey = "DEMO-2";
  tasks[2].parentKey = "DEMO-4";
  tasks[3].parentKey = "DEMO-3";
}
window.writes = [];
window.taskRevision = key => tasks.find(t => t.key === key).updatedAt;
window.reviseTask = (key) => {
  const i = tasks.findIndex((task) => task.key === key);
  tasks[i] = {
    ...tasks[i],
    description: "Verify workspace links after reconnect",
    updatedAt: new Date(Date.parse(tasks[i].updatedAt) + 1).toISOString(),
  };
};
window.started = 0;
window.comments = [];
window.postCalls = 0;
window.statusChanges = 0;
export const useRpc = (rpc) => async (q) => {
  const method = rpc.name.split(".").pop();
  if (["create", "comment", "update", "attach", "start"].includes(method))
    window.writes.push(method);
  switch (method) {
    case "managed": {
      if (q.action !== "status") {
        (window.runActions ??= []).push(q.action);
        if (q.action === "approve") window.scope = q.scope;
        window.runState = { approve: "running", stop: "stopped", pause: "paused", resume: "running" }[q.action];
      }
      return window.runState ? {
        runId: "ba0b794f-82bf-48e2-a65e-0bead314f2d6", state: window.runState,
        revision: 1, completed: 0, keys: ["DEMO-4"], message: "Checking delivery",
      } : { state: "idle", keys: [], revision: 0, completed: 0, message: "" };
    }
    case "checkout":
      return {
        state: window.checkoutState || "available",
        owner: window.checkoutState === "reserved"
          ? { key: "DEMO-2", session: "ab123456", role: "builder", reason: "delivery" }
          : undefined,
      };
    case "start":
      window.started++;
      if (window.loseStart) {
        window.pendingStart = "3";
        throw Error("Lost start reply");
      }
      window.linked = "new";
      window.launch = q;
      return { threadId: "new", state: "linked" };
    case "create": {
      const t = {
        ...tasks[3],
        key: "DEMO-5",
        parentKey: undefined,
        title: q.title,
        description: q.description,
      };
      tasks.push(t);
      if (window.lose) throw Error();
      return t;
    }
    case "links":
      return [];
    case "metrics":
      return { inputTokens: 120, totalCostUsd: 0 };
    case "quota":
      if (window.checkpointAt) return [{ provider: "Demo", remaining: 0,
        at: window.checkpointAt, interval: 18000, reset: null }];
      return window.inboxCase ? [{
        provider: "Demo", remaining: 0, at: new Date().toISOString(),
        interval: 18000, reset: new Date(Date.now() + 180000).toISOString(),
      }] : [];
    case "capacity":
      return [
        { provider: "Demo", remaining: 12, reset: null, at: new Date().toISOString(), interval: 18000 },
        { provider: "Other provider", remaining: 0.25, reset: null, at: new Date().toISOString(), interval: null },
      ];
    case "list":
      if (window.boardAccess)
        return { access: window.boardAccess, prefix: "", stages: [], tasks: [], hasMore: false };
      return {
        prefix: "DEMO",
        stages: [],
        hasMore: false,
        tasks: window.single ? [] : tasks,
        access: window.readonly ? "readonly" : "write",
      };
    case "decision": {
      if (window.reviewCommit === "b") throw Error("Stale");
      const submission = "24eba219-107b-41bc-8ab1-b99febf417ad";
      if (!q.approval) return { state: "preview", submission, body: q.reviewed + "\nRelease decision · Operator approved the listed scope\nSubmission · " + submission };
      if (q.approval.submission !== submission || !q.approval.confirmed) throw Error("Missing approval");
      window.writes.push("decision");
      return { state: "recorded" };
    }
    case "review":
      return {
        revision: (window.reviewCommit || "a").repeat(40),
        sessions: [
          { id: "aa123456-1111-4111-8111-111111111111", model: "Builder", reviewer: false, readOnly: false },
          { id: "bb123456-1111-4111-8111-111111111111", model: "Reviewer", reviewer: true, readOnly: true },
          { id: "cc123456-1111-4111-8111-111111111111", model: "Unverified", reviewer: true, readOnly: false },
        ],
      };
    case "writers":
      return { state: window.writerState || "unknown", submission: "24eba219-107b-41bc-8ab1-b99febf417ad" };
    case "comment":
      window.postCalls++;
      if (window.dropPost) throw Error("unconfirmed");
      window.comments.unshift({ ...q, createdAt: new Date().toISOString() });
      if (window.losePost) throw Error("lost reply");
      return { ok: true };
    case "inboxnote":
      return { key: q.key, note: window.comments.find(m => m.key === q.key)?.body ?? null };
    case "show":
      if (window.readonly && q.requireWrite) throw Error("read-only");
      return {
        pending: window.pendingStart,
        idea: window.idea === q.key,
        task: tasks.find((t) => t.key === (window.overrideTaskKey || q.key)),
        comments: window.comments.filter((m) => m.key === q.key).slice(0, 10),
        threads: window.linked ? [window.linked] : [],
      };
    case "attach":
      if (window.pendingStart && window.linked && !q.verifyOnly) throw Error("Expected verification");
      if (q.verifyOnly && (q.threadId !== window.linked || q.threadId !== window.pendingStart)) throw Error("Missing link");
      if (window.pendingStart && window.pendingStart !== q.threadId) throw Error("Wrong session");
      window.pendingStart = undefined;
      window.linked = q.threadId;
      return { ok: true };
    case "update":
      window.statusChanges++;
      return tasks.find((t) => t.key === q.key);
    default:
      throw Error(rpc.name);
  }
};
