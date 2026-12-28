import { useState, useEffect } from "react";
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
    name: "Personal",
    branch: "",
  },
];
export const useWorkspaces = ({ where, groupBy }) => {
  const items = (window.single ? [workspace] : list).filter(where);
  if (!groupBy) return items;
  return [...new Set(items.map((w) => w.projectId))].map((id) => ({
    ...groupBy(items.find((w) => w.projectId === id)),
    items: items.filter((w) => w.projectId === id),
  }));
};
export const useWorkspace = (w) => w;
// Only the snapshot changes. The picker receives no new list or reference.
export function useAgent(ref) {
  const [snapshot, setSnapshot] = useState(window.liveSnapshot);
  useEffect(() => {
    if (!window.liveSnapshot || ref?.id !== window.liveSnapshot.id) return;
    window.updateSession = (changes) => {
      window.liveSnapshot = { ...window.liveSnapshot, ...changes };
      setSnapshot(window.liveSnapshot);
    };
    return () => {
      delete window.updateSession;
    };
  }, [ref?.id]);
  return snapshot && snapshot.id === ref?.id ? snapshot : ref;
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
    case "start":
      window.started++;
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
    case "capacity":
      return [{ provider: "Demo", remaining: 12, reset: null }];
    case "list":
      return {
        prefix: "DEMO",
        stages: [],
        hasMore: false,
        tasks: window.single ? [] : tasks,
        access: window.readonly ? "readonly" : "write",
      };
    case "comment":
      window.postCalls++;
      if (window.dropPost) throw Error("unconfirmed");
      window.comments.unshift({ ...q, createdAt: new Date().toISOString() });
      if (window.losePost) throw Error("lost reply");
      return { ok: true };
    case "show":
      if (window.readonly && q.requireWrite) throw Error("read-only");
      return {
        idea: window.idea === q.key,
        task: tasks.find((t) => t.key === (window.overrideTaskKey || q.key)),
        comments: window.comments.filter((m) => m.key === q.key).slice(0, 10),
        threads: window.linked ? [window.linked] : [],
      };
    case "attach":
      window.linked = q.threadId;
      return { ok: true };
    case "update":
      window.statusChanges++;
      return tasks.find((t) => t.key === q.key);
    default:
      throw Error(rpc.name);
  }
};
