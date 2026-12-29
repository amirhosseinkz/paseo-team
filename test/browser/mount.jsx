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
  window.liveId = id;
  window.liveSnapshot = refs[2];
  window.refs = [{ kind, key, id, hostId }];
}
if (window.inboxCase) {
  const failed = { ...refs[3], title: "Check deployment", workspaceId: "c" };
  const permission = { ...refs[2], title: "Confirm changes", status: "error" };
  const second = {
    ...permission,
    id: "4",
    key: "4",
    title: "/tmp/secret-note",
    workspaceId: "d",
    status: "idle",
    labels: { task: "DEMO-5" },
    provider: "grok",
  };
  window.liveId = permission.id;
  window.liveSnapshot = permission;
  const excluded = (id, change) => ({
    ...failed,
    id,
    key: id,
    title: "Excluded " + id,
    ...change,
  });
  window.refs = [
    failed,
    permission,
    second,
    { ...permission, key: "duplicate" },
    excluded("foreign", { hostId: "elsewhere" }),
    excluded("foreign permission", {
      workspaceId: "w",
      hostId: "elsewhere",
      status: "running",
      attentionReason: "permission",
    }),
    {
      ...permission,
      hostId: "elsewhere",
      key: "foreign-collision",
      title: "Excluded duplicate",
    },
    excluded("hidden", { background: true }),
    excluded("archived", { workspaceId: "archived" }),
    excluded("unlinked", { workspaceId: "unlinked" }),
    excluded("missing", { workspaceId: "unknown" }),
    excluded("closed", { status: "closed", attentionReason: "permission" }),
    excluded("stale", {
      status: "running",
      attentionReason: "permission",
      lastActivityAt: new Date(Date.now() - 300000).toISOString(),
    }),
    excluded("invalid", { lastActivityAt: "invalid" }),
    excluded("future", {
      lastActivityAt: new Date(Date.now() + 600000).toISOString(),
    }),
  ];
  window.comments.push({
    key: "DEMO-3",
    body: "Leave this permission for Paseo.",
    createdAt: "2026-04-01T12:00:00.000Z",
  });
}
window.opened = [];
const colors = new Proxy(
  {
    foreground: "#102336",
    foregroundMuted: "#445468",
    surface0: "#f2f5fa",
    surface1: "#fff",
    surface2: "#e5e9ee",
    border: "#ccd5e0",
    accent: "#135a97",
    accentForeground: "#ffffff",
    ...(window.mode === "dark" ? {
      foreground: "#f5f8ff",
      foregroundMuted: "#becade",
      surface0: "#101926",
      surface1: "#18283a",
      surface2: "#243954",
      border: "#63738a",
      accent: "#81d8fa",
      accentForeground: "#102336",
    } : {}),
  },
  { get: (o, k) => o[k] ?? o.foreground },
);
createRoot(document.querySelector("#root")).render(
  <Team
    host={{ id: "h", label: "Local" }}
    params={window.single ? { workspaceId: "missing" } : {}}
    theme={{ colors }}
    navigation={
      window.noNavigation
        ? undefined
        : {
            openAgent: (a) => {
              window.opened.push(a);
              window.agent = a.agentId;
            },
          }
    }
  />,
);
