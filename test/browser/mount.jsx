import { createRoot } from "react-dom/client";
const refs = [
  "Interface design",
  "Session routing",
  "Review tests",
  "Board adapter",
].map((title, i) => ({
  kind: "agent",
  key: "" + i,
  id: "" + i,
  title,
  hostId: "h",
  workspaceId: "w",
  background: false,
  lastActivityAt: new Date(Date.now() - i * 22000).toISOString(),
  status: ["running", "idle", "running", "error"][i],
  attentionReason: i === 2 ? "permission" : null,
  labels: i === 3 ? {} : { task: "DEMO-" + (i + 1) },
  provider: ["grok", "codex", "kimi", "deepseek"][i],
}));
import { Team } from "../../client/Team";
window.refs = window.pickerCase
  ? [
      { ...refs[3], title: "Main failure" },
      { ...refs[0], workspaceId: "b", title: "Beta build", labels: {} },
      { ...refs[1], workspaceId: "c", title: "Private session", labels: {} },
      { ...refs[2], hostId: "elsewhere", workspaceId: "c" },
    ]
  : refs;
if (window.liveCase) {
  const { kind, key, id, hostId } = refs[2];
  window.liveSnapshot = refs[2];
  window.refs = [{ kind, key, id, hostId }];
}
const colors = new Proxy(
  {
    foreground: "#102336",
    foregroundMuted: "#445468",
    surface0: "#f2f5fa",
    surface1: "#fff",
    surface2: "#e5e9ee",
    border: "#ccd5e0",
  },
  { get: (o, k) => o[k] ?? o.foreground },
);
createRoot(document.querySelector("#root")).render(
  <Team
    host={{ id: "h", label: "Local" }}
    params={window.single ? { workspaceId: "missing" } : {}}
    theme={{ colors }}
    navigation={{ openAgent: (a) => (window.agent = a.agentId) }}
  />,
);
