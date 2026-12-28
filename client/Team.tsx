import { useEffect, useState, useRef } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  useAgents,
  useHosts,
  useRpc,
  useWorkspaces,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import {
  boardList,
  boardShow,
  boardCreate,
  boardUpdate,
  boardComment,
  type BoardStatus,
  type BoardTask,
  type BoardComment,
} from "../shared/board";
import { Sessions } from "./Sessions";
import { inScope } from "./activity";
import { filterTasks, names, order } from "./flow";
import { useWorkspace, type WorkspaceRef } from "@getpaseo/plugin/client";
import { Overview } from "./Overview";
import { Assignment } from "./Assignment";

const mint = "#65dfc0",
  navy = "#162338",
  ice = "#c5d6ed",
  amber = "#ffc16f";
const colors: Record<BoardStatus, string> = {
  on_hold: amber,
  in_progress: "#79bfff",
  in_review: "#c2abff",
  done: mint,
  todo: "#cee1f7",
  backlog: "#a2b0c5",
  canceled: "#efaab8",
};
const row = {
  flexDirection: "row",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
} as const;
const title = { fontSize: 18, fontWeight: "700", letterSpacing: -0.4 } as const;
const tag = { fontSize: 11, fontWeight: "700", letterSpacing: 1.2 } as const;
const hero = {
  borderRadius: 20,
  backgroundColor: navy,
  padding: 18,
  gap: 14,
} as const;
function Button({
  label,
  action,
  selected = false,
  disabled = false,
  primary = false,
}: {
  label: string;
  action: () => void;
  selected?: boolean;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => ({
        opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
        minHeight: 44,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 14,
        borderRadius: 12,
        backgroundColor: primary ? mint : selected ? navy : "#e5edf6",
      })}
    >
      <Text
        style={{
          color: selected ? "white" : navy,
          fontWeight: "600",
          fontSize: 14,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

type ChoiceProps = {
  space: WorkspaceRef;
  pick: () => void;
  q: string;
  theme: PluginScreenProps["theme"];
};
function Choice({ space, pick, q, theme }: ChoiceProps) {
  const w = useWorkspace(space),
    c = theme.colors;
  if (
    !w ||
    !eligible(w, space.hostId) ||
    ![w.projectDisplayName, w.name, w.title, w.branch]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase().trim())
  )
    return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={pick}
      style={({ pressed }) => ({
        backgroundColor: pressed ? c.surface2 : c.surface1,
        padding: 16,
        borderRadius: 14,
        gap: 5,
        borderWidth: 1,
        borderColor: c.border,
      })}
    >
      <Text style={{ ...title, color: c.foreground }}>
        {w.projectDisplayName || w.name}
      </Text>
      <Text style={{ color: c.foregroundMuted }}>
        {w.title || w.name} · {w.branch || w.kind} ›
      </Text>
    </Pressable>
  );
}
function eligible(
  w: {
    hostId: string;
    projectId: string | null;
    archivingAt: string | null;
    background: boolean;
  },
  host: string,
) {
  return w.hostId === host && !w.background && !w.archivingAt && !!w.projectId;
}
export function Team(props: PluginScreenProps) {
  const { host, theme } = props,
    c = theme.colors;
  const spaces = useWorkspaces({
    hosts: [host.id],
    where: (w) => eligible(w, host.id),
    orderBy: ["lastPromptAt", "desc"],
  });
  const [chosen, select] = useState<string | null>(null),
    [q, find] = useState("");
  const current =
    spaces.find((w) => w.id === (chosen ?? props.params?.workspaceId)) ??
    (chosen === null && spaces.length === 1 ? spaces[0] : undefined);
  if (current)
    return (
      <Bound
        key={current.key}
        {...props}
        space={current}
        change={() => {
          select("");
          find("");
        }}
      />
    );
  return (
    <ScrollView
      style={{ backgroundColor: c.surface0, flex: 1 }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={{
          maxWidth: 860,
          width: "100%",
          alignSelf: "center",
          padding: 20,
          gap: 12,
        }}
      >
        <View style={hero}>
          <Text style={{ ...tag, color: mint }}>TEAM KIT</Text>
          <Text
            accessibilityRole="header"
            style={{ fontSize: 27, fontWeight: "700", color: "white" }}
          >
            Choose a workspace
          </Text>
          <Text style={{ color: ice, lineHeight: 21 }}>
            {spaces.length
              ? "Tasks belong to the project. Agent sessions and new assignments stay in the workspace you choose."
              : "Open a project in Paseo to see its workspaces here."}
          </Text>
        </View>
        {!!spaces.length && (
          <TextInput
            value={q}
            onChangeText={find}
            placeholder="Search projects and branches"
            accessibilityLabel="Search projects and branches"
            placeholderTextColor={c.foregroundMuted}
            style={{
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.border,
              color: c.foreground,
              padding: 13,
              minHeight: 46,
            }}
          />
        )}
        {spaces.map((space) => (
          <Choice
            key={space.key}
            {...{ space, q, theme }}
            pick={() => select(space.id)}
          />
        ))}
      </View>
    </ScrollView>
  );
}
type BoundProps = PluginScreenProps & {
  space: WorkspaceRef;
  change: () => void;
};
function Bound(props: BoundProps) {
  const w = useWorkspace(props.space);
  if (!w || !eligible(w, props.host.id) || !w.projectId)
    return <Button label="Choose workspace" action={props.change} />;
  return (
    <Dashboard
      key={w.projectId}
      {...props}
      projectId={w.projectId}
      project={w.projectDisplayName || w.name}
      workspaceName={w.title || w.name}
    />
  );
}
type Board = {
  tasks: BoardTask[];
  stages: string[];
  hasMore: boolean;
  prefix: string;
  access: string;
};
type Detail = { task: BoardTask; comments: BoardComment[] };
function Dashboard(
  props: BoundProps & {
    projectId: string;
    project: string;
    workspaceName: string;
  },
) {
  const { space, projectId, project, workspaceName } = props,
    id = space.id;
  const { host, navigation, theme } = props,
    c = theme.colors;
  const scroll = useRef<ScrollView>(null);
  const [wide, size] = useState(false);
  const online = useHosts().some(
    (h) => h.serverId === host.id && h.status === "online",
  );
  const refs = useAgents({
    hosts: [host.id],
    where: (s) => inScope(s, host.id, id),
  });
  const count = new Set(refs.map((r) => r.id)).size;
  const list = useRpc(boardList),
    show = useRpc(boardShow),
    create = useRpc(boardCreate),
    update = useRpc(boardUpdate),
    comment = useRpc(boardComment);
  const [sessionsOnly, toggleSessions] = useState(false);
  const [board, set] = useState<Board>(),
    [detail, inspect] = useState<Detail>(),
    [filter, focus] = useState(""),
    [query, search] = useState("");
  const [creating, compose] = useState(false),
    [subject, write] = useState(""),
    [goal, describe] = useState("");
  const [note, edit] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [stamp, time] = useState(0);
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
      inspect(undefined);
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
  function open(key: string) {
    void run(async () => {
      const d = await show({ projectId, key });
      inspect(d);
      edit("");

      compose(false);
    });
  }
  const task = detail?.task;
  const linked = useAgents({
    hosts: [host.id],
    where: (s) =>
      inScope(s, host.id, id) && !!task && s.labels?.task === task.key,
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
  const blocked = board?.access !== "write" || busy || !stamp || stale;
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
      const t = await update({ projectId, key: task.key, ...change });
      inspect({ ...fresh, task: t });

      await refresh();
    });
  }

  async function started(agentId: string) {
    if (!task) return;
    await run(async () => {
      try {
        await update({ projectId, key: task.key, status: "in_progress" });
        inspect(await show({ projectId, key: task.key }));
        await refresh();
      } finally {
        navigation?.openAgent({ serverId: host.id, agentId });
      }
    });
  }
  const panel = {
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    minWidth: 0,
  };
  const muted = { color: c.foregroundMuted, fontSize: 13, lineHeight: 19 };
  const heading = { ...title, color: c.foreground };
  function field(
    hint: string,
    value: string,
    onChangeText: (v: string) => void,
    maxLength: number,
    multiline = false,
  ) {
    return (
      <TextInput
        accessibilityLabel={hint}
        placeholder={hint}
        value={value}
        onChangeText={onChangeText}
        editable={!busy}
        maxLength={maxLength}
        multiline={multiline}
        placeholderTextColor={c.foregroundMuted}
        style={{
          minHeight: multiline ? 94 : 44,
          textAlignVertical: multiline ? "top" : "center",
          padding: 12,
          borderRadius: 11,
          borderWidth: 1,
          borderColor: c.border,
          color: c.foreground,
          fontSize: 14,
          backgroundColor: c.surface0,
        }}
      />
    );
  }
  const form = (
    <View style={panel}>
      <Text style={heading}>New task</Text>
      {field("Task title", subject, write, 200)}
      {field(
        "Goal, constraints and what counts as done",
        goal,
        describe,
        4000,
        true,
      )}
      <Text style={muted}>
        Anyone with board access can read this task. Saving it won’t start an
        agent.
      </Text>
      <View style={row}>
        <Button
          primary
          label={busy ? "Saving…" : "Create task"}
          disabled={
            board?.access !== "write" || busy || !stamp || !subject.trim()
          }
          action={() =>
            run(async () => {
              const t = await create({
                projectId,
                title: subject.trim(),
                description: goal.trim(),
              });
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
            disabled={busy}
            action={() => {
              inspect(undefined);

              edit("");
            }}
          />
        </View>
        <Text style={heading}>{task.title}</Text>
        <Text selectable style={{ color: c.foreground, lineHeight: 21 }}>
          {task.description || "No description yet."}
        </Text>
        {stale && (
          <Button label="Reload updated task" action={() => open(task.key)} />
        )}
        {!!owners.length && (
          <View style={hero}>
            <Text style={{ ...tag, color: mint }}>LINKED SESSIONS</Text>
            {owners.map((a, i) => (
              <Button
                key={a.id}
                label={
                  owners.length === 1
                    ? "Open original thread"
                    : "Open thread " + (i + 1)
                }
                primary
                disabled={!navigation}
                action={() =>
                  navigation?.openAgent({ serverId: host.id, agentId: a.id })
                }
              />
            ))}
            <Text style={{ color: ice, lineHeight: 20 }}>
              Continue this task in its existing thread to avoid duplicate work.
            </Text>
          </View>
        )}
        {!owners.length &&
          (task.status === "todo" || task.status === "backlog") && (
            <Assignment
              key={task.key + task.updatedAt}
              task={task}
              space={space}
              host={host}
              theme={theme}
              disabled={blocked}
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
              disabled={blocked || task.status === s}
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
                disabled={blocked}
                action={() => move({ stage: s })}
              />
            ))}
          </View>
        )}
        <Text style={heading}>Evidence & handoff</Text>
        {field("Result, checks and next step", note, edit, 2000, true)}
        <View style={row}>
          <Button
            label="Add note"
            primary
            disabled={!note.trim() || blocked}
            action={() =>
              run(async () => {
                await comment({ projectId, key: task.key, body: note.trim() });
                edit("");
                inspect(await show({ projectId, key: task.key }));
                await refresh();
              })
            }
          />
          <Button
            label="Handoff template"
            disabled={!!note || busy}
            action={() =>
              edit(
                "Previous writer stopped?\nFiles and checks reviewed\nRemaining risks\nNext owner and action",
              )
            }
          />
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
      onNew={() => compose(true)}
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
      {field("Search tasks", query, search, 200)}
      {!results.length && <Text style={muted}>No matching tasks.</Text>}
      {results.map((t) => (
        <Pressable
          key={t.key}
          accessibilityRole="button"
          disabled={busy || !!note || !!subject || !!goal}
          onPress={() => open(t.key)}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor:
              pressed || task?.key === t.key ? c.surface2 : c.surface1,
            padding: 10,
            borderRadius: 10,
            minHeight: 60,
          })}
        >
          <View
            style={{
              width: 5,
              borderRadius: 4,
              height: 32,
              backgroundColor: colors[t.status],
            }}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text
              numberOfLines={2}
              style={{ color: c.foreground, fontSize: 15, fontWeight: "600" }}
            >
              {t.title}
            </Text>
            <Text style={muted}>
              {t.key} · {names[t.status]}
              {t.stage ? "   ·   " + t.stage : ""}
            </Text>
          </View>
          <Text style={{ color: c.foregroundMuted, fontSize: 20 }}>›</Text>
        </Pressable>
      ))}
    </View>
  );
  const newTaskButton = (
    <>
      {!!tasks.length && !creating && (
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
      onLayout={(e) => size(e.nativeEvent.layout.width >= 870)}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={{
          maxWidth: 1120,
          width: "100%",
          alignSelf: "center",
          padding: wide ? 24 : 14,
          gap: 15,
          paddingBottom: 80,
        }}
      >
        <View style={row}>
          <Text
            accessibilityRole="header"
            style={{
              color: c.foreground,
              fontSize: 25,
              fontWeight: "700",
              letterSpacing: -0.7,
              flexGrow: 1,
            }}
          >
            Team Kit
          </Text>
          <Button
            label={wide ? "Switch workspace" : "Switch"}
            disabled={busy || !!note || !!subject || !!goal}
            action={props.change}
          />
          {online && (
            <>
              <Button
                disabled={busy}
                label="Refresh"
                action={() =>
                  run(async () => {
                    await refresh();
                    if (task) inspect(await show({ projectId, key: task.key }));
                  })
                }
              />
              {wide && newTaskButton}
            </>
          )}
        </View>

        <Text style={muted}>
          {project} / {workspaceName}
          {board?.prefix ? "   ·   " + board.prefix : ""}
        </Text>
        {(!!note || !!subject || !!goal) && (
          <Text style={muted}>
            Save or discard your draft before switching workspaces.
          </Text>
        )}
        {!online ? (
          <Text style={muted}>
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
                        <View key={s} style={row}>
                          <Text style={{ ...tag, color: c.foregroundMuted }}>
                            0{i + 1}
                          </Text>
                          <Text
                            style={{
                              flex: 1,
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
