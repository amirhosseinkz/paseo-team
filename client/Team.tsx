import { ManagedRun } from "./ManagedRun";
import { Projects, eligible } from "./Projects";
import { Control, Linker } from "./Control";
import { Office } from "./Office";
import { useContext, useEffect, useState, useRef, createContext } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  useAgent, type AgentRef,
  useAgents,
  useHosts,
  useRpc,
  useWorkspaces,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import {
  quotaAlerts,
  attachThread,
  deskLinks,
  boardList,
  boardShow,
  boardCreate,
  boardUpdate,
  boardComment,
  writerStatus,
  type BoardStatus,
  type BoardTask,
  type BoardComment,
} from "../shared/board";
import { useReports, reportTime } from "./capacity";
import { Sessions } from "./Sessions";
import { activity, inScope } from "./activity";
import { filterTasks, names, order, playbooks } from "../shared/flow";
import { useWorkspace, type WorkspaceRef } from "@getpaseo/plugin/client";
import { Overview } from "./Overview";
import { Evidence } from "./Evidence";
import { PlanEditor } from "./PlanEditor";
import { unsafeNote, newPlan, planForTask, type Plan } from "../shared/plan";
import { Assignment } from "./Assignment";
import { chrome, fieldChrome, pagePad, ring, row, statusColor, surface } from "./visual";

const KitColors = createContext<PluginScreenProps["theme"]["colors"] | null>(null);
const mint = chrome.mintDeep,
  navy = chrome.navy,
  ice = chrome.mist;
const colors: Record<BoardStatus, string> = statusColor;
const title = { fontSize: 18, fontWeight: "700", letterSpacing: -0.3, lineHeight: 24 } as const;
const tag = { fontSize: 12, fontWeight: "700", letterSpacing: 0.6 } as const;
const hero = {
  borderRadius: 16,
  backgroundColor: navy,
  borderWidth: 1,
  borderColor: chrome.edge,
  padding: 16,
  gap: 12,
} as const;
function Button({
  controlRef,
  label,
  action,
  expanded,
  selected,
  disabled = false,
  primary = false,
}: {
  controlRef?: React.Ref<View>;
  label: string;
  action: () => void;
  expanded?: boolean;
  selected?: boolean;
  disabled?: boolean;
  primary?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const tone = useContext(KitColors);
  const fill = primary ? mint : selected ? navy : (tone?.surface2 ?? chrome.chip);
  const labelColor = primary ? navy : selected ? chrome.white : (tone?.foreground ?? navy);
  const focusColor = primary ? navy : selected ? mint : (tone?.foreground ?? navy);
  return (
    <Pressable
      ref={controlRef}
      accessibilityRole="button"
      aria-pressed={selected}
      accessibilityState={{ disabled, expanded }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => ({
        ...ring(focused, focusColor),
        opacity: disabled ? 0.55 : pressed ? 0.82 : 1,
        minHeight: 44,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 14,
        borderRadius: 12,
        backgroundColor: fill,
        maxWidth: "100%",
      })}
    >
      <Text
        style={{
          color: labelColor,
          fontWeight: "600",
          fontSize: 14,
          lineHeight: 18,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function PlaybookCard({
  name,
  hint,
  disabled,
  onPress,
}: {
  name: string;
  hint: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => ({
        flexBasis: 210,
        flexGrow: 1,
        minWidth: 0,
        borderRadius: 14,
        backgroundColor: pressed ? "#1a334c" : navy,
        padding: 14,
        gap: 6,
        minHeight: 44,
        ...ring(focused, mint, chrome.edge),
      })}
    >
      <Text style={{ fontWeight: "700", color: mint }}>{name} ↗</Text>
      <Text style={{ color: ice, lineHeight: 20 }}>{hint}</Text>
    </Pressable>
  );
}

function TaskRow({
  title: label,
  meta,
  selected,
  disabled,
  onOpen,
  color,
  foreground,
  mutedColor,
  surface: fill,
  raised,
}: {
  title: string;
  meta: string;
  selected: boolean;
  disabled: boolean;
  onOpen: () => void;
  color: string;
  foreground: string;
  mutedColor: string;
  surface: string;
  raised: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={selected}
      disabled={disabled}
      onPress={onOpen}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: pressed || selected ? raised : fill,
        padding: 12,
        borderRadius: 12,
        minHeight: 64,
        minWidth: 0,
        ...ring(focused, foreground),
      })}
    >
      <View
        style={{
          width: 5,
          borderRadius: 4,
          height: 32,
          backgroundColor: color,
        }}
      />
      <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <Text numberOfLines={2} style={{ color: foreground, fontSize: 15, lineHeight: 20, fontWeight: "600" }}>
          {label}
        </Text>
        <Text style={{ color: mutedColor, fontSize: 13, lineHeight: 18 }}>{meta}</Text>
      </View>
      <Text style={{ color: mutedColor, fontSize: 20 }}>›</Text>
    </Pressable>
  );
}

// Keep dismissal local to this plugin session, including screen remounts.
let welcomeDismissed = false;

function FirstRunNotice({
  theme,
  onSkip,
}: {
  theme: PluginScreenProps["theme"];
  onSkip: () => void;
}) {
  const c = theme.colors;
  const [focus, set] = useState(false);
  return (
    <View style={{ gap: 8, padding: 16 }}>
      <Text style={{ color: c.foreground, fontSize: 15, lineHeight: 21 }}>
        Choose a workspace, then select a task to preview an assignment. Start one assignment or approve a linked plan for managed execution.
      </Text>
      <Text style={{ color: c.foreground, lineHeight: 21 }}>
        People with host access can read board data. Keep credentials and private evidence off the board.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skip first run"
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        onPress={onSkip}
        style={({ pressed }) => ({
          alignSelf: "flex-start",
          minHeight: 44,
          justifyContent: "center",
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: focus ? c.foreground : "transparent",
          backgroundColor: pressed ? c.surface2 : c.surface1,
        })}
      >
        <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 14 }}>
          Skip
        </Text>
      </Pressable>
    </View>
  );
}

export function Team(props: PluginScreenProps) {
  const { host, theme } = props;
  return (
    <KitColors.Provider value={theme.colors}>
      <TeamScreen {...props} host={host} theme={theme} />
    </KitColors.Provider>
  );
}
function TeamScreen(props: PluginScreenProps) {
  const { host, theme } = props;
  const practices = useRef(new Map<string, string>());
  const plans = useRef(new Map<string, Plan>());
  const [firstRun, setFirstRun] = useState(!welcomeDismissed);
  function dismissWelcome() {
    welcomeDismissed = true;
    setFirstRun(false);
  }
  const [selection, select] = useState<{
    host: string;
    id: string;
    requested: string;
    expectedProject?: string;
  } | null>(null);
  const requested = props.params?.workspaceId ?? "";
  const active =
    selection?.host === host.id && selection.requested === requested
      ? selection
      : null;
  const id = active?.id ?? requested;
  const expectedProject = active?.expectedProject;
  const spaces = useWorkspaces({
    hosts: [host.id],
    where: (w) =>
      eligible(w, host.id) &&
      w.id === id &&
      (!expectedProject || w.projectId === expectedProject),
  });
  const current = spaces.find((w) => w.id === id && w.hostId === host.id);
  const enter = (id: string, expectedProject?: string) => {
    if (id) dismissWelcome();
    select({ host: host.id, id, requested, expectedProject });
  };
  if (current)
    return (
      <Bound
        key={current.key}
        {...props}
        practices={practices.current}
        plans={plans.current}
        space={current}
        enter={enter}
        expectedProject={expectedProject}
        change={() => enter("")}
      />
    );
  return (
    <Projects
      key={host.id}
      {...{ host, theme, enter }}
      navigation={props.navigation}
      missing={!!id}
      guide={firstRun ? (
        <FirstRunNotice theme={theme} onSkip={dismissWelcome} />
      ) : (
        <View style={row}>
          <Button label="Getting started" action={() => setFirstRun(true)} />
        </View>
      )}
    />
  );
}
type BoundProps = PluginScreenProps & {
  practices: Map<string, string>;
  plans: Map<string, Plan>;
  space: WorkspaceRef;
  change: () => void;
  enter: (id: string, expectedProject?: string) => void;
  expectedProject?: string;
};
function Bound(props: BoundProps) {
  const w = useWorkspace(props.space);
  if (
    !w ||
    w.id !== props.space.id ||
    !eligible(w, props.host.id) ||
    !w.projectId ||
    (props.expectedProject && w.projectId !== props.expectedProject)
  )
    return (
      <Projects
        host={props.host}
        theme={props.theme}
        enter={props.enter}
        navigation={props.navigation}
        missing
      />
    );
  return (
    <Dashboard
      key={JSON.stringify([w.projectId, w.id])}
      {...props}
      projectId={w.projectId}
      project={w.projectDisplayName || w.name}
      directory={w.directory}
      workspaceName={[w.title || w.name, w.branch].filter(Boolean).join(" · ")}
    />
  );
}
function Sibling({
  host,
  theme,
  space,
  projectId,
  choose,
}: Pick<BoundProps, "host" | "theme" | "space"> & {
  projectId: string;
  choose: (id: string) => void;
}) {
  const w = useWorkspace(space);
  const running = useAgents({
    hosts: [host.id],
    where: (a) => inScope(a, host.id, space.id) && a.status === "running",
  });
  const attention = useAgents({
    hosts: [host.id],
    where: (a) =>
      inScope(a, host.id, space.id) &&
      (a.status === "error" || a.attentionReason === "permission"),
  });
  if (
    !w ||
    w.id !== space.id ||
    w.projectId !== projectId ||
    !eligible(w, host.id)
  )
    return null;
  const name = [w.title || w.name, w.branch].filter(Boolean).join(" · ");
  const active = new Set(running.map((a) => a.id)).size;
  const alerts = new Set(attention.map((a) => a.id)).size;
  const counts = `${active} running · ${alerts} ${alerts === 1 ? "needs" : "need"} attention`;
  const c = theme.colors;
  const [siblingFocus, setSiblingFocus] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${name}, ${counts}`}
      onPress={() => choose(space.id)}
      onFocus={() => setSiblingFocus(true)}
      onBlur={() => setSiblingFocus(false)}
      style={({ pressed }) => ({
        ...row,
        minHeight: 48,
        padding: 12,
        borderRadius: 12,
        backgroundColor: pressed ? c.surface2 : c.surface1,
        ...ring(siblingFocus, c.foreground),
        maxWidth: "100%",
      })}
    >
      <Text
        style={{
          color: c.foreground,
          fontWeight: "600",
          flexGrow: 1,
          flexShrink: 1,
        }}
      >
        {name}
      </Text>
      <Text style={{ color: c.foregroundMuted }}>{counts}</Text>
    </Pressable>
  );
}

type Board = {
  tasks: BoardTask[];
  stages: string[];
  hasMore: boolean;
  prefix: string;
  access: string;
};
type Detail = {
  pending?: string;
  threads?: string[];
  idea?: boolean;
  task: BoardTask;
  comments: BoardComment[];
};
const handoffFields = [
  ["Goal", "Summarize the task goal above in shareable terms", 320],
  ["Previous writer", "Who was writing? Stopped, active or unconfirmed?", 260],
  ["Evidence", "Which revision, files or checks did you verify?", 600],
  ["Unfinished work", "What still needs to be finished? Enter None if complete.", 300],
  ["Blockers", "What remains unknown or needs approval?", 300],
  ["Next step", "Who should do what next, once safe?", 340],
] as const;

function handoffBody(key: string, answers: string[]) {
  return [
    key + " · Handoff",
    ...handoffFields.map(([label], i) => label + ": " + answers[i].trim()),
  ].join("\n");
}

function TaskSession({ agent, host, workspace, taskKey, attached, label, navigation }: {
  agent: AgentRef;
  host: string;
  workspace: string;
  taskKey: string;
  attached: boolean;
  label: string;
  navigation: PluginScreenProps["navigation"];
}) {
  const snapshot = useAgent(agent);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!snapshot) return;
    const age = Date.now() - Date.parse(snapshot.lastActivityAt);
    if (!(age >= 0 && age < 300000)) return;
    const timer = setTimeout(() => tick(n => n + 1), 300001 - age);
    return () => clearTimeout(timer);
  }, [snapshot?.lastActivityAt]);
  const item = snapshot && snapshot.id === agent.id && agent.hostId === host &&
    (attached || snapshot.labels?.task === taskKey) &&
    (!snapshot.labels?.task || snapshot.labels.task === taskKey)
    ? activity(snapshot, host, workspace, Date.now()) : null;
  if (!item) return <Text style={{ color: ice }}>Session changed. Refresh and check Tasks.</Text>;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: ice, lineHeight: 20 }}>
        {item.role} · {agent.id.slice(0, 8)} · {item.status} · {attached ? "Attached in Tasks" : "Task label only"}
      </Text>
      <View style={row}>
        <Button label={label} primary disabled={!navigation}
          action={() => navigation?.openAgent({ serverId: host, agentId: agent.id })} />
      </View>
    </View>
  );
}

function Dashboard(
  props: BoundProps & {
    projectId: string;
    project: string;
    workspaceName: string;
    directory: string;
  },
) {
  const { space, projectId, project, workspaceName } = props,
    id = space.id;
  const { host, navigation, theme } = props,
    c = theme.colors;
  const practiceKey = JSON.stringify([host.id, projectId]);
  const planKey = JSON.stringify([host.id, projectId, id]);
  const [plan, setPlan] = useState(() => props.plans.get(planKey) ?? newPlan());
  function savePlan(next: Plan) {
    if (next.confirmed && next.workspacePractice.trim())
      props.practices.set(practiceKey, next.workspacePractice.trim());
    props.plans.set(planKey, next);
    setPlan(next);
  }
  const scroll = useRef<ScrollView>(null);
  const [frame, setFrame] = useState(0);
  const wide = frame >= 870;
  const online = useHosts().some(
    (h) => h.serverId === host.id && h.status === "online",
  );
  const refs = useAgents({
    hosts: [host.id],
    where: (s) => inScope(s, host.id, id),
  });
  const count = new Set(refs.map((r) => r.id)).size;
  const attach = useRpc(attachThread),
    findLinks = useRpc(deskLinks),
    list = useRpc(boardList),
    show = useRpc(boardShow),
    create = useRpc(boardCreate),
    update = useRpc(boardUpdate),
    checkWriters = useRpc(writerStatus),
    comment = useRpc(boardComment);
  const [sessionsOnly, toggleSessions] = useState(false);
  const [board, set] = useState<Board>(),
    [detail, inspect] = useState<Detail>(),
    [filter, focus] = useState(""),
    [query, search] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [creating, compose] = useState(false),
    [subject, write] = useState(""),
    [goal, describe] = useState("");
  const [answers, setAnswers] = useState<string[]>(),
    [reviewed, review] = useState(""),
    [unconfirmed, holdPost] = useState(false),
    [receipt, setReceipt] = useState("");
  const [submission, setSubmission] = useState("");
  const [independent, confirmIndependent] = useState(false);
  const [nextOwner, proposeOwner] = useState("");
  const [approvedRevision, verifyRevision] = useState("");
  const [plainNote, edit] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [stamp, time] = useState(0);
  const task = detail?.task;
  const quota = useRpc(quotaAlerts);
  const [checkpoint, setCheckpoint] = useState("");
  const interruptions = useReports(
    online && stamp && task && answers && !unconfirmed && !checkpoint
      ? JSON.stringify([host.id, projectId, task.key, stamp]) : "",
    () => quota({ projects: [projectId] }),
  );
  const ownerName = answers ? nextOwner.trim() : "";
  const draft = answers && task
    ? handoffBody(task.key, answers) + (checkpoint ? "\n" + checkpoint : "") +
      "\nTask revision · " + (approvedRevision || task.updatedAt) + (ownerName
      ? "\nApproved next owner · " + ownerName
      : "")
    : plainNote;
  const note = ownerName && submission ? draft + "\nSubmission · " + submission : draft;
  const lock = useRef(false),
    seq = useRef(0);
  const request = useRef(list);
  request.current = list;
  async function refresh() {
    const n = ++seq.current;
    try {
      const b = await request.current({ projectId });
      if (n !== seq.current) return;
      set(b);
      time(Date.now());
      warn("");
    } catch {
      if (n === seq.current) {
        time(0);
        warn(
          "Could not read the board. Check that Tasks is installed on this host and press Refresh.",
        );
      }
    }
  }
  useEffect(() => {
    if (!online || !id) {
      set(undefined);
      // Keep an outstanding draft bound to its inspector across reconnects.
      if (!note) inspect(undefined);
      time(0);
      return;
    }
    void refresh();
    const t = setInterval(() => {
      if (!lock.current) void refresh();
    }, 60000);
    return () => {
      clearInterval(t);
      seq.current++;
    };
  }, [online, id, projectId]);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    seq.current++;
    try {
      await fn();
    } catch {
      time(0);
      warn(
        "Could not confirm the action. Check Tasks and the original thread, then refresh before trying again.",
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function reloadSelected() {
    void run(async () => {
      await refresh();
      if (!task) return;
      const latest = await show({ projectId, key: task.key });
      if (latest.task.key !== task.key) throw Error();
      if (answers && !unconfirmed) {
        review("");
        verifyRevision("");
        setReceipt("Draft kept. Check the latest goal and review again.");
      }
      inspect(latest);
    });
  }

  function open(key: string) {
    if (note) return;
    setReceipt("");
    void run(async () => {
      const d = await show({ projectId, key });
      if (d.task.key !== key) throw Error();
      inspect(d);
      edit("");

      compose(false);
    });
  }
  const [expanded, expand] = useState(false);
  const candidates = useWorkspaces({
    hosts: [host.id],
    where: (w) =>
      eligible(w, host.id) && w.projectId === projectId && w.id !== id,
  });
  const siblings = Array.from(
    new Map(
      candidates
        .filter((w) => w.hostId === host.id && w.id && w.id !== id)
        .map((w) => [w.id, w]),
    ).values(),
  );
  const switchLocked =
    busy ||
    creating ||
    !!task ||
    !!note ||
    !!subject ||
    !!goal ||
    uncertain ||
    !!detail?.pending;
  const showSiblings = online && siblings.length > 0;
  const openSiblings = showSiblings && !switchLocked && expanded;
  useEffect(() => {
    if (switchLocked || !showSiblings) expand(false);
  }, [switchLocked, showSiblings]);

  const linked = useAgents({
    hosts: [host.id],
    where: (s) =>
      inScope(s, host.id, id) &&
      !!task &&
      (s.labels?.task === task.key || !!detail?.threads?.includes(s.id)),
  });
  const owners = [
    ...new Map(
      linked.filter((a) => a.hostId === host.id).map((a) => [a.id, a]),
    ).values(),
  ];
  useEffect(() => {
    if (creating || task) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [task?.key, creating]);

  const tasks = board?.tasks ?? [],
    results = filterTasks(tasks, filter, query);

  const stale =
    !!task &&
    tasks.find((t) => t.key === task.key)?.updatedAt !== task.updatedAt;
  const blocked =
    !!detail?.idea || board?.access !== "write" || busy || !stamp || stale;
  const body = note.trim();
  const incomplete = answers?.some((answer) => !answer.trim());
  const unsafe = unsafeNote(body);
  const ready = !!body && !incomplete && !unsafe && body.length <= 2000;
  const preview = !!answers && reviewed === task?.updatedAt;

  function reviewHandoff() {
    if (!task || !answers || blocked || !ready || lock.current) return;
    if (!ownerName) {
      verifyRevision(task.updatedAt);
      review(task.updatedAt);
      return;
    }
    void run(async () => {
      confirmIndependent(false);
      const { state, submission } = await checkWriters({
        body: draft,
        projectId, key: task.key, updatedAt: task.updatedAt,
        workspaceId: id, directory: props.directory,
      });
      if (state !== "stopped" || !submission) {
        setReceipt(state === "pending" ? "Handoff held. Delivery is uncertain." :
          state === "open" ? "Handoff held. A linked session or background job is still open." :
          "Handoff held. Could not confirm that all linked sessions stopped.");
        return;
      }
      setReceipt("Linked sessions are closed. Verify the files and any independent writers before approval.");
      setSubmission(submission);
      verifyRevision(task.updatedAt);
      review(task.updatedAt);
    });
  }

  function clearDraft() {
    setCheckpoint("");
    setSubmission("");
    confirmIndependent(false);
    proposeOwner("");
    verifyRevision("");
    edit("");
    setAnswers(undefined);
    review("");
    holdPost(false);
    setReceipt("");
  }

  function postNote() {
    if (!task || blocked || !ready || unconfirmed || (answers && !preview) ||
        (ownerName && (!independent || !submission || approvedRevision !== task.updatedAt)))
      return;
    void run(async () => {
      const key = task.key;
      const fresh = await show({ projectId, key, requireWrite: true });
      if (fresh.task.key !== key) throw Error();
      inspect(fresh);
      if (fresh.idea) {
        review("");
        setReceipt("This proposal needs approval. No note sent.");
        return;
      }
      if (fresh.comments.some((m) => m.body === body)) {
        clearDraft();
        setReceipt("Matching note already present. No copy sent.");
        return;
      }
      if (fresh.task.updatedAt !== task.updatedAt) {
        verifyRevision("");
        setSubmission("");
        confirmIndependent(false);
        review("");
        await refresh();
        setReceipt("Task changed. Check the latest goal before posting.");
        return;
      }
      try {
        await comment({
          projectId, key, updatedAt: task.updatedAt, body, approvedOwner: ownerName || undefined,
          approval: ownerName ? {
            workspaceId: id, directory: props.directory, submission, independentWritersStopped: true,
          } : undefined,
        });
      } catch {
        holdPost(true);
        return;
      }
      clearDraft();
      setReceipt("Note posted.");
      await refresh();
      try {
        inspect(await show({ projectId, key }));
      } catch {
        setReceipt("Note posted. Refresh to load the latest comments.");
      }
    });
  }

  function checkDelivery() {
    if (!task || !unconfirmed) return;
    void run(async () => {
      const latest = await show({ projectId, key: task.key });
      if (latest.task.key !== task.key) throw Error();
      inspect(latest);
      if (latest.comments.some((m) => m.body === body)) {
        clearDraft();
        setReceipt("Matching note found. No copy sent.");
      } else {
        setReceipt(
          "No match in recent comments. Check the full history in Tasks.",
        );
      }
    });
  }

  async function move(change: { status?: BoardStatus; stage?: string | null }) {
    if (!task || blocked) return;
    await run(async () => {
      const fresh = await show({ projectId, key: task.key });
      if (fresh.task.updatedAt !== task.updatedAt) {
        inspect(fresh);
        await refresh();
        warn("Task changed. Check the latest details first.");
        return;
      }
      const t = await update({ projectId, key: task.key, updatedAt: task.updatedAt, ...change });
      inspect({ ...fresh, task: t });

      await refresh();
    });
  }

  async function started(agentId: string) {
    if (!task) return;
    navigation?.openAgent({ serverId: host.id, agentId });
    await run(async () => {
      inspect(await show({ projectId, key: task.key }));
      await refresh();
    });
  }
  const panel = surface(c);
  const muted = { color: c.foregroundMuted, fontSize: 13, lineHeight: 19 };
  const heading = { ...title, color: c.foreground };
  const [fieldFocus, setFieldFocus] = useState("");
  function field(
    hint: string,
    value: string,
    onChangeText: (v: string) => void,
    maxLength: number,
    multiline = false,
    readOnly = false,
    labeled = false,
  ) {
    const control = (
      <TextInput
        accessibilityLabel={hint}
        placeholder={hint}
        value={value}
        onChangeText={onChangeText}
        editable={!busy && !readOnly}
        maxLength={maxLength}
        multiline={multiline}
        placeholderTextColor={c.foregroundMuted}
        onFocus={() => setFieldFocus(hint)}
        onBlur={() => setFieldFocus((current) => (current === hint ? "" : current))}
        style={fieldChrome(c, fieldFocus === hint, multiline)}
      />
    );
    if (!labeled) return control;
    return (
      <View style={{ gap: 4, minWidth: 0, flexGrow: 1 }}>
        <Text style={{ color: c.foreground, fontWeight: "600", fontSize: 14, lineHeight: 20 }}>
          {hint}
        </Text>
        {control}
      </View>
    );
  }
  const privateTask = unsafeNote(subject) || unsafeNote(goal);
  const form = (
    <View style={panel}>
      <Text style={heading}>New task</Text>
      <Text style={muted}>
        {project} / {workspaceName} · {board?.prefix}
      </Text>
      {!goal && (
        <>
          <Text style={muted}>
            Start with a brief or write your own. Edit the steps before saving.
          </Text>
          <View style={row}>
            {playbooks.map((b) => (
              <Button
                key={b.name}
                label={b.name}
                disabled={busy}
                action={() => describe(b.brief)}
              />
            ))}
          </View>
        </>
      )}
      {privateTask && <Text accessibilityRole="alert" style={muted}>Remove possible credentials before creating this task.</Text>}
      {field("Task title", subject, write, 200, false, false, true)}
      {field(
        "Goal, constraints and what counts as done",
        goal,
        describe,
        4000,
        true,
        false,
        true,
      )}
      <Text style={muted}>
        Anyone with board access can read this task. Saving it won’t start an
        agent.
      </Text>
      <View style={row}>
        {uncertain && !busy && (
          <View style={{ gap: 6 }}>
            <Text accessibilityRole="alert" style={muted}>
              The task may already exist. Check Tasks before creating another
              copy.
            </Text>
            {tasks
              .filter((t) => t.title === subject.trim())
              .map((t) => (
                <Button
                  key={t.key}
                  label={"Open existing " + t.key}
                  action={() => {
                    setUncertain(false);
                    write("");
                    describe("");
                    open(t.key);
                  }}
                />
              ))}
            <Button
              label="I checked Tasks and found no copy"
              disabled={!stamp}
              action={() => setUncertain(false)}
            />
          </View>
        )}
        <Button
          primary
          label={busy ? "Saving…" : "Create task"}
          disabled={
            board?.access !== "write" ||
            busy ||
            !stamp ||
            uncertain ||
            privateTask || !subject.trim()
          }
          action={() =>
            run(async () => {
              setUncertain(true);
              const t = await create({
                projectId,
                title: subject.trim(),
                description: goal.trim(),
              });
              setUncertain(false);
              write("");
              describe("");
              compose(false);
              focus("");
              search("");
              inspect({ task: t, comments: [] });
              await refresh();
            })
          }
        />
        <Button
          label="Cancel"
          disabled={busy}
          action={() => {
            compose(false);
            setUncertain(false);
            write("");
            describe("");
          }}
        />
      </View>
    </View>
  );
  const inspector =
    task && detail ? (
      <View style={panel}>
        <View style={row}>
          <Text style={{ ...tag, color: c.foregroundMuted, flex: 1 }}>
            {task.key} / {names[task.status]}
          </Text>
          <Button
            label="Close"
            disabled={busy || !!note}
            action={() => {
              inspect(undefined);
              clearDraft();
            }}
          />
        </View>
        <Text style={heading}>{task.title}</Text>
        <Text selectable style={{ color: c.foreground, lineHeight: 21 }}>
          {task.description || "No description yet."}
        </Text>
        {stale && (
          <Button
            label="Reload updated task"
            disabled={busy}
            action={reloadSelected}
          />
        )}
        {detail?.idea && (
          <Text style={muted}>Proposal awaiting approval in Tasks.</Text>
        )}
        {detail.pending && (
          <Text accessibilityRole="alert" style={muted}>
            A start is awaiting confirmation. Check the original workspace for session{" "}
            {detail.pending.slice(0, 8)}. Verify the exact session before confirming its link.
            Another start is blocked across all workspaces.
          </Text>
        )}
        {!owners.length && !!detail?.threads?.length && (
          <Text style={muted}>
            Existing thread attached outside this active session list. Check
            Tasks before assigning.
          </Text>
        )}
        {!!owners.length && (
          <View style={hero}>
            <Text style={{ ...tag, color: mint }}>LINKED SESSIONS</Text>
            {owners.map((a, i) => (
              <TaskSession key={a.id} agent={a} host={host.id} workspace={id} taskKey={task.key}
                attached={!!detail.threads?.includes(a.id)} navigation={navigation}
                label={owners.length === 1 ? "Open original thread" : "Open thread " + (i + 1)} />
            ))}
            <Text style={{ color: ice, lineHeight: 20 }}>
              Continue this task in its existing thread to avoid duplicate work.
            </Text>
          </View>
        )}
        {!blocked && !["done", "canceled"].includes(task.status) && (
          <Linker
            taskKey={task.key}
            pending={detail.pending}
            key={task.key}
            scope={{ host: host.id, workspace: id }}
            existing={detail.threads ?? []}
            disabled={busy || !!note}
            attach={(threadId) =>
              run(async () => {
                await attach({
                  ...(detail.pending && detail.threads?.includes(threadId) ? { verifyOnly: true as const } : {}),
                  projectId,
                  threadId,
                  workspaceId: id,
                  key: task.key,
                  updatedAt: task.updatedAt,
                });
                inspect(await show({ projectId, key: task.key }));
                await refresh();
              })
            }
          />
        )}
        {!owners.length &&
          !detail?.threads?.length &&
          !detail?.idea &&
          !detail.pending &&
          (task.status === "todo" || task.status === "backlog") && (
            <Assignment
              key={JSON.stringify([task.key, task.updatedAt, plan.revision, plan.confirmed])}
              planning={planForTask(plan, task.key, tasks)}
              task={task}
              space={space}
              host={host}
              theme={theme}
              disabled={blocked || !!note}
              onStarted={started}
            />
          )}
        <Text style={{ ...tag, color: c.foregroundMuted }}>MOVE TASK</Text>
        <View style={row}>
          {order.map((s) => (
            <Button
              key={s}
              label={names[s]}
              selected={s === task.status}
              disabled={blocked || !!note || task.status === s}
              action={() => move({ status: s })}
            />
          ))}
        </View>
        <Text style={muted}>
          Status changes affect the board only. Open the agent thread to pause
          or resume work.
        </Text>
        {!!board?.stages.length && (
          <View style={row}>
            {[null, ...board.stages].map((s) => (
              <Button
                key={s || "-"}
                label={s || "No stage"}
                selected={task.stage === s}
                disabled={blocked || !!note}
                action={() => move({ stage: s })}
              />
            ))}
          </View>
        )}
        {!detail.idea && !detail.pending && (
          <Evidence
            key={JSON.stringify([task.key, task.updatedAt, props.directory])}
            {...{ task, projectId, theme, Button }}
            workspaceId={id}
            directory={props.directory}
            disabled={blocked || !!note}
          />
        )}
        <Text accessibilityRole="header" style={heading}>
          {answers
            ? preview || unconfirmed
              ? "Review handoff"
              : "Prepare handoff"
            : "Evidence & handoff"}
        </Text>
        {!answers && !unconfirmed && (
          <>
            {field(
              "Result, checks and next step",
              plainNote,
              (value) => {
                setReceipt("");
                edit(value);
              },
              2000,
              true,
              blocked,
              true,
            )}
            <Button
              label="Prepare handoff"
              disabled={blocked || !!note}
              action={() => {
                if (note || lock.current || blocked) return;
                clearDraft();
                setAnswers(handoffFields.map(() => ""));
              }}
            />
          </>
        )}
        {answers && (
          <>
            <Text style={muted}>
              Check the files and task history. Confirm the previous writer has
              stopped before anyone takes over. Keep uncertain work on hold.
              Posting only adds a comment.
            </Text>
            {!preview && !unconfirmed && (
              <Text style={{ color: c.foreground, fontWeight: "600" }}>
                {task.key} · {task.title}
              </Text>
            )}
            {!preview &&
              !unconfirmed &&
              handoffFields.map(([label, prompt, limit], i) => (
                <View key={label} style={{ gap: 5 }}>
                  <Text style={{ color: c.foreground, fontWeight: "600" }}>
                    {label}
                  </Text>
                  {field(
                    prompt,
                    answers[i],
                    (value) => {
                      setReceipt("");
                      review("");
                      setAnswers((old) =>
                        old?.map((item, n) => (n === i ? value : item)),
                      );
                    },
                    limit,
                    true,
                    blocked,
                  )}
                </View>
              ))}
            {!preview && !unconfirmed && (
              <>
                {!!checkpoint ? (
                  <>
                    <Text selectable style={muted}>{checkpoint}</Text>
                    <Button label="Remove quota snapshot" disabled={blocked} action={() => setCheckpoint("")} />
                  </>
                ) : interruptions.length > 0 && (
                  <>
                    <Text style={muted}>
                      Check the affected account in Paseo Usage. Include a report only if it interrupted this task.
                    </Text>
                    {interruptions.map((r, i) => (
                      <View
                        key={i}
                        style={{
                          gap: 6,
                          padding: 12,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: c.border,
                          backgroundColor: c.surface0,
                          minWidth: 0,
                        }}
                      >
                        <Text style={muted}>{r.provider} · {reportTime(r)}</Text>
                        <Button label={"Include quota report " + (i + 1)} disabled={blocked} action={() => {
                          setCheckpoint("Quota snapshot · " + r.provider + " · 0% remaining · Paseo Usage · " +
                            r.at + " · " + (r.interval ? r.interval + "s window" : "interval unknown") +
                            " · " + (r.reset ? "resets " + r.reset : "reset unknown"));
                          review("");
                        }} />
                      </View>
                    ))}
                  </>
                )}
                <Text style={muted}>
                  Optional transfer record. Leave this blank to post a checkpoint only.
                  Naming a new owner requires all linked sessions and background work to have stopped.
                </Text>
                {field("Next owner for approval", nextOwner, value => {
                  proposeOwner(value);
                  setSubmission("");
                  verifyRevision("");
                  review("");
                  setReceipt("");
                }, 100, false, blocked, true)}
              </>
            )}
          </>
        )}
        {(preview || unconfirmed) && (
          <Text
            selectable
            style={{
              color: c.foreground,
              lineHeight: 22,
              backgroundColor: c.surface0,
              borderWidth: 1,
              borderColor: c.border,
              padding: 14,
              borderRadius: 12,
            }}
          >
            {body}
          </Text>
        )}
        {!!note && (
          <Text style={muted}>
            {body.length} / 2000 · Visible to everyone with board access. Omit
            credentials and private evidence.
          </Text>
        )}
        {unsafe && (
          <Text accessibilityRole="alert" style={muted}>
            Remove possible credentials before sharing.
          </Text>
        )}
        {!!receipt && (
          <Text accessibilityRole="alert" style={muted}>
            {receipt}
          </Text>
        )}
        {unconfirmed && (
          <Text accessibilityRole="alert" style={muted}>
            Delivery unconfirmed. Check Tasks before discarding. This draft
            cannot be sent again.
          </Text>
        )}
        <View style={row}>
          {unconfirmed ? (
            <Button
              label="Check recent comments"
              disabled={busy}
              action={checkDelivery}
            />
          ) : answers && !preview ? (
            <Button
              label="Review handoff"
              disabled={!ready || blocked}
              action={reviewHandoff}
            />
          ) : (
            <>
              {!!ownerName && preview && (
                <Button
                  label="I verified independent writers have stopped"
                  selected={independent}
                  disabled={blocked}
                  action={() => confirmIndependent(!independent)}
                />
              )}
              <Button
                label={ownerName ? "Approve and record handoff" : answers ? "Post" : "Add note"}
                primary
                disabled={!ready || blocked || (!!ownerName && !independent)}
                action={postNote}
              />
              {preview && (
                <Button
                  label="Edit handoff"
                  disabled={busy}
                  action={() => { setSubmission(""); verifyRevision(""); confirmIndependent(false); review(""); }}
                />
              )}
            </>
          )}
          {!!note && (
            <Button label="Discard draft" disabled={busy} action={clearDraft} />
          )}
        </View>
        {detail.comments.map((m, i) => (
          <View
            key={i}
            style={{
              gap: 4,
              borderTopWidth: 1,
              borderColor: c.border,
              paddingTop: 10,
            }}
          >
            <Text style={muted}>{new Date(m.createdAt).toLocaleString()}</Text>
            <Text selectable style={{ color: c.foreground, lineHeight: 20 }}>
              {m.body}
            </Text>
          </View>
        ))}
      </View>
    ) : null;

  const summary = board ? (
    <Overview
      theme={theme}
      tasks={tasks}
      filter={filter}
      focus={focus}
      stamp={stamp}
      hasMore={board.hasMore}
      onNew={() => {
        toggleSessions(false);
        compose(true);
      }}
      disabled={busy || !stamp || board.access !== "write" || creating}
      project={project}
    />
  ) : !error ? (
    <Text style={muted}>Checking Tasks…</Text>
  ) : null;
  const listPanel = (
    <View style={panel}>
      <View style={row}>
        <Text style={{ ...heading, flex: 1 }}>Tasks · {results.length}</Text>
        {!!(query || filter) && (
          <Button
            label="Clear"
            action={() => {
              focus("");
              search("");
            }}
          />
        )}
      </View>
      {field("Search tasks", query, search, 200, false, false, true)}
      {!results.length && <Text style={muted}>No matching tasks.</Text>}
      {results.map((t) => (
        <TaskRow
          key={t.key}
          title={t.title}
          meta={
            t.key +
            " · " +
            names[t.status] +
            (t.stage ? "   ·   " + t.stage : "")
          }
          selected={task?.key === t.key}
          disabled={busy || !!note || !!subject || !!goal}
          onOpen={() => open(t.key)}
          color={colors[t.status]}
          foreground={c.foreground}
          mutedColor={c.foregroundMuted}
          surface={c.surface1}
          raised={c.surface2}
        />
      ))}
    </View>
  );
  const newTaskButton = (
    <>
      {board?.access === "write" && !creating && (
        <Button
          primary
          label="New task"
          disabled={board?.access !== "write" || busy || !stamp || !!note}
          action={() => {
            toggleSessions(false);
            compose(true);
            inspect(undefined);
          }}
        />
      )}
    </>
  );
  const agents = (
    <View style={panel}>
      <View style={row}>
        <Text style={{ ...heading, flex: 1 }}>Agents · {count}</Text>
        {navigation && (
          <Button
            label="Workspace"
            action={() =>
              navigation.openWorkspace({ workspaceId: id, serverId: host.id })
            }
          />
        )}
      </View>
      {count ? (
        <Sessions {...props} workspaceId={id} />
      ) : (
        <Text style={muted}>Start an assignment to see its agent here.</Text>
      )}
      <Text style={muted}>
        Open a thread to review results, respond to a permission request or
        continue a stalled run.
      </Text>
    </View>
  );
  return (
    <ScrollView
      ref={scroll}
      style={{ flex: 1, backgroundColor: c.surface0 }}
      onLayout={(e) => {
        const next = Math.round(e.nativeEvent.layout.width);
        setFrame((current) => (current === next ? current : next));
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={{
          maxWidth: 1120,
          width: "100%",
          alignSelf: "center",
          padding: pagePad(frame),
          gap: wide ? 16 : 12,
          paddingBottom: 80,
        }}
      >
        <View style={row}>
          <Text
            accessibilityRole="header"
            style={{
              color: c.foreground,
              fontSize: wide ? 28 : 22,
              lineHeight: wide ? 34 : 28,
              fontWeight: "700",
              letterSpacing: -0.5,
              flexGrow: 1,
              flexShrink: 1,
            }}
          >
            {project}
          </Text>
          {showSiblings && (
            <Button
              label="Project workspaces"
              expanded={openSiblings}
              disabled={switchLocked}
              action={() => {
                if (!switchLocked && !lock.current) expand((value) => !value);
              }}
            />
          )}
          <Button
            label="Switch workspace"
            disabled={switchLocked}
            action={() => {
              if (!switchLocked && !lock.current) props.change();
            }}
          />
          {online && (
            <>
              <Button disabled={busy} label="Refresh" action={reloadSelected} />
              {wide && newTaskButton}
            </>
          )}
        </View>

        <Text style={muted}>
          {workspaceName} · {props.host.label || "Local host"}
          {board?.prefix ? "   ·   " + board.prefix : ""}
        </Text>
        <PlanEditor projectPractice={props.practices.get(practiceKey)} plan={plan} save={savePlan} theme={theme} Button={Button} />
        <ManagedRun key={planKey} {...{plan, tasks, theme, Button, projectId}}
          workspaceId={id} directory={props.directory} writable={board?.access === "write"} />
        {openSiblings && (
          <View style={{ gap: 4 }}>
            {siblings.map((sibling) => (
              <Sibling
                key={sibling.key}
                space={sibling}
                {...{ host, theme, projectId }}
                choose={(target) => {
                  if (!switchLocked && !lock.current)
                    props.enter(target, projectId);
                }}
              />
            ))}
          </View>
        )}
        {(!!note || !!subject || !!goal) && (
          <Text style={muted}>
            Save or discard your draft before switching workspaces.
          </Text>
        )}
        {!online ? (
          <Text
            accessibilityRole="alert"
            style={{
              ...muted,
              color: c.foreground,
              backgroundColor: c.surface1,
              borderColor: c.border,
              borderWidth: 1,
              borderRadius: 12,
              padding: 12,
            }}
          >
            Host offline. Reconnect to see this workspace.
          </Text>
        ) : (
          <>
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={{ color: c.statusDanger, lineHeight: 21 }}
              >
                {error}
              </Text>
            )}

            {board?.access === "write" &&
              !creating &&
              !task &&
              !tasks.length && (
                <View style={panel}>
                  <Text style={heading}>What do you want to accomplish?</Text>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                  >
                    {playbooks.map((b) => (
                      <PlaybookCard
                        key={b.name}
                        name={b.name}
                        hint={b.hint}
                        disabled={busy || !stamp}
                        onPress={() => {
                          describe(b.brief);
                          compose(true);
                          toggleSessions(false);
                        }}
                      />
                    ))}
                  </View>
                  <Text style={muted}>
                    Choose a starting point to draft a task. You’ll preview the
                    agent’s instructions before starting.
                  </Text>
                </View>
              )}
            {!creating && !task && (
              <Office
                {...props}
                workspaceId={id}
                refs={refs}
                findLinks={board?.prefix && stamp ? findLinks : undefined}
                projectId={projectId}
                stamp={stamp}
                tasks={tasks}
                locked={busy || !stamp || !!note || !!subject || !!goal}
                open={(key) => {
                  toggleSessions(false);
                  open(key);
                }}
              />
            )}
            {board?.prefix && !creating && !task && (
              <Control
                scope={{ host: host.id, workspace: id }}
                projectId={projectId}
                tasks={tasks}
                stamp={stamp}
                locked={busy || !stamp || !!note || !!goal || !!subject}
                open={(key) => {
                  toggleSessions(false);
                  open(key);
                }}
              />
            )}
            {board && board.access !== "write" && (
              <View style={panel}>
                <Text style={heading}>
                  {board.access === "readonly"
                    ? "Read-only board"
                    : board.access === "ambiguous"
                      ? "Multiple linked boards"
                      : "Connect Tasks"}
                </Text>
                <Text style={muted}>
                  {board.access === "readonly"
                    ? "This board starts agents automatically. Turn off automatic starts in Tasks before assigning work here."
                    : "In Tasks, link exactly one board to this Paseo project. Then press Refresh. You can still open agent sessions below."}
                </Text>
              </View>
            )}
            {!wide && (
              <View style={row}>
                <Button
                  label="Tasks"
                  selected={!sessionsOnly}
                  action={() => toggleSessions(false)}
                />
                <Button
                  label={"Agents · " + count}
                  selected={sessionsOnly}
                  action={() => toggleSessions(true)}
                />
                {newTaskButton}
              </View>
            )}
            {(wide || !sessionsOnly) &&
              (!board || board.prefix) &&
              !creating &&
              !task &&
              summary}
            <View
              style={{
                flexDirection: wide ? "row" : "column",
                alignItems: wide ? "flex-start" : "stretch",
                gap: 14,
              }}
            >
              {(wide || !sessionsOnly) && (
                <View
                  style={{ gap: 14, minWidth: 0, ...(wide ? { flex: 1 } : {}) }}
                >
                  {creating ? form : inspector}
                  {!!tasks.length && listPanel}
                  {board?.access === "write" && !tasks.length && !creating && (
                    <View style={panel}>
                      <Text style={heading}>How it works</Text>
                      {[
                        "Write a task and save it on this board.",
                        "Preview the brief and start one agent.",
                        "Open its thread, review the work and mark it done.",
                      ].map((s, i) => (
                        <View key={s} style={{ ...row, alignItems: "flex-start" }}>
                          <View
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 14,
                              backgroundColor: navy,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ ...tag, color: mint }}>0{i + 1}</Text>
                          </View>
                          <Text
                            style={{
                              flex: 1,
                              minWidth: 0,
                              lineHeight: 21,
                              color: c.foreground,
                            }}
                          >
                            {s}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}
              {(wide || sessionsOnly) && (
                <View style={wide ? { width: 350 } : undefined}>{agents}</View>
              )}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}
