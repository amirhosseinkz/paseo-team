// Client-only projection. Never copy arbitrary titles, labels or paths into a row.
type Session = {
  hostId: string;
  workspaceId: string;
  id: string;
  background: boolean;
  status: string;
  lastActivityAt: string;
  parentAgentId: string | null;
  attentionReason: string | null;
  labels: Readonly<Record<string, string>>;
  provider: string;
};
export function inScope(s: Session, host: string, workspace: string) {
  return (
    !!host &&
    !!workspace &&
    s.hostId === host &&
    s.workspaceId === workspace &&
    s.background === false &&
    s.status !== "closed"
  );
}
const names: Record<string, string> = {
  codex: "Codex",
  "codex-second": "Codex",
  "codex-tractor": "Codex",
  "codex-original": "Codex",
  kimi: "Kimi",
  "dl-deepseek": "DeepSeek",
  grok: "Grok",
  deepseek: "DeepSeek",
  claude: "Claude",
  gemini: "Gemini",
};
const states = ["initializing", "idle", "running", "error"];
const roles = [
  "builder",
  "designer",
  "tester",
  "reviewer",
  "lead",
  "supervisor",
];
export function activity(
  s: Session,
  host: string,
  workspace: string,
  now: number,
) {
  if (!inScope(s, host, workspace)) return null;
  const stamp =
    typeof s.lastActivityAt === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s.lastActivityAt)
      ? Date.parse(s.lastActivityAt)
      : NaN;
  const seconds =
    Number.isFinite(now) && Number.isFinite(stamp) && stamp <= now
      ? Math.floor((now - stamp) / 1000)
      : null;
  const stale = seconds === null || seconds >= 300;
  const status = stale || !states.includes(s.status) ? "unknown" : s.status;
  const task = s.labels?.task,
    role = s.labels?.role;
  const provider =
    typeof s.provider === "string" ? s.provider.split("/")[0] : "";
  return {
    name: Object.prototype.hasOwnProperty.call(names, provider)
      ? names[provider]
      : "Agent",
    role: roles.includes(role) ? role : s.parentAgentId ? "Worker" : "Session",
    task:
      typeof task === "string" &&
      /^([A-Z][A-Z0-9]{0,9}-[1-9]\d{0,8}|S\d{2,4})$/.test(task)
        ? task
        : "Task unlinked",
    status,
    elapsed:
      seconds === null
        ? "Time unknown"
        : seconds < 60
          ? seconds + "s"
          : seconds < 3600
            ? Math.floor(seconds / 60) + "m"
            : seconds < 86400
              ? Math.floor(seconds / 3600) + "h"
              : Math.floor(seconds / 86400) + "d",
    note:
      seconds === null
        ? "Activity time unavailable"
        : stale
          ? "Stale activity"
          : s.attentionReason === "permission"
            ? "Awaiting permission"
            : status === "idle"
              ? s.attentionReason === "finished"
                ? "Turn finished"
                : "Idle reason unknown"
              : status === "error"
                ? "Inspect original thread"
                : status === "unknown"
                  ? "State unavailable"
                  : "",
  };
}

// Only the native title is eligible. Reject the entire value before shortening
// or rendering it, including in accessibility labels.
export function sessionTitle(title: string | null, fallback: string) {
  if (
    !title ||
    title.length > 96 ||
    !/^[\p{L}\p{M}\p{N} ,’'()·–—-]+$/u.test(title)
  )
    return fallback;
  const value = title.trim().replace(/ +/g, " ");
  if (
    !/\p{L}/u.test(value) ||
    /(?:secret|password|passwd|token|bearer|credential|api[ -]?key|private[ -]?key|authorization|\b(?:sk|ghp|github|xox[baprs])-|AKIA|ASIA[A-Z0-9]{12})/i.test(
      value,
    ) ||
    /[a-z0-9-]{24}|\d{8}/i.test(value)
  )
    return fallback;
  return value;
}
