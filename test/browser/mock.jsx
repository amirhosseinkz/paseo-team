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
  status: ["in_progress", "in_review", "on_hold", "todo"][i],
  description: "Test example",
  updatedAt: new Date().toISOString(),
  stage: null,
}));
window.started = 0;
export const useRpc = (rpc) => async (q) => {
  switch (rpc.name.split(".").pop()) {
    case "start":
      window.started++;
      window.linked = "new";
      window.launch = q;
      return { threadId: "new", state: "linked" };
    case "create": {
      const t = {
        ...tasks[3],
        key: "DEMO-5",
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
        access: "write",
      };
    case "show":
      return {
        task: tasks.find((t) => t.key === q.key),
        comments: [],
        threads: window.linked ? [window.linked] : [],
      };
    case "attach":
      window.linked = q.threadId;
      return { ok: true };
    case "update":
      return tasks.find((t) => t.key === q.key);
    default:
      throw Error(rpc.name);
  }
};
