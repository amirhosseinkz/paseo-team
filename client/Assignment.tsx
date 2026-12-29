import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  usePaseo,
  useRpc,
  useWorkspace,
  type PluginScreenProps,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { checkoutStatus, startAssignment, boardShow, type BoardTask, type CheckoutStatus } from "../shared/board";
import { unsafeNote, type planForTask } from "../shared/plan";
import { assignment, availableProviders, roles, type Role } from "../shared/flow";

type Props = Pick<PluginScreenProps, "host" | "theme"> & {
  task: BoardTask;
  planning: ReturnType<typeof planForTask>;
  space: WorkspaceRef;
  onStarted: (agentId: string) => Promise<void>;
  disabled: boolean;
};

export function Assignment({
  task,
  planning,
  space,
  host,
  theme,
  onStarted,
  disabled,
}: Props) {
  const workspace = useWorkspace(space);
  if (
    !workspace?.projectId ||
    space.hostId !== host.id ||
    !["todo", "backlog"].includes(task.status)
  )
    return null;
  return (
    <Picker
      key={JSON.stringify([
        host.id,
        space.id,
        workspace.projectId,
        workspace.directory,
        task, planning,
      ])}
      {...{ task, planning, space, host, theme, onStarted, disabled }}
      projectId={workspace.projectId}
      cwd={workspace.directory}
    />
  );
}

function Picker({
  task,
  planning,
  space,
  host,
  theme,
  onStarted,
  disabled,
  projectId,
  cwd,
}: Props & { projectId: string; cwd: string }) {
  const paseo = usePaseo();
  const inspect = useRpc(checkoutStatus);
  const show = useRpc(boardShow),
    launch = useRpc(startAssignment);
  const [providers, setProviders] = useState<
    ReturnType<typeof availableProviders>
  >([]);
  const [revision, refresh] = useState(0);
  const [provider, selectProvider] = useState("");
  const [role, setRole] = useState<Role>("builder");
  const [model, selectModel] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof assignment>>();
  const [checkout, setCheckout] = useState<CheckoutStatus>();
  const owner = checkout?.owner;
  useEffect(() => {
    if (!preview) return;
    let current = true;
    void inspect({ projectId, workspaceId: space.id, directory: cwd })
      .then(result => { if (current) setCheckout(result); })
      .catch(() => { if (current) setCheckout({ state: "unknown" }); });
    return () => { current = false; };
  }, [preview, projectId, space.id, cwd]);
  const [message, setMessage] = useState("");
  const [focused, setFocused] = useState<string>();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const active = useRef(false);
  const colors = theme.colors;
  const blocked = disabled || busy;
  const selected = providers.find((p) => p.id === provider);
  const proposed = planning.step;
  const targetMismatch = proposed && [
    [proposed.role, role],
    [proposed.workspace, space.id],
    [proposed.provider, provider],
    [proposed.model, model],
  ].some(([expected, actual]) => expected.trim() && expected.trim() !== actual);

  useLayoutEffect(() => {
    active.current = !disabled;
    if (disabled) setPreview(undefined);
    return () => {
      active.current = false;
    };
  }, [disabled]);

  useEffect(() => {
    let current = true;
    setMessage("Loading providers…");
    async function discover() {
      try {
        // The plugin SDK inherits this API from its optional client peer.
        const api = paseo as typeof paseo & {
          providers?: {
            waitForReady(options: { cwd: string }): Promise<{
              entries: Parameters<typeof availableProviders>[0];
            }>;
          };
        };
        if (!api.providers) throw Error("Provider discovery unavailable");
        const snapshot = await api.providers.waitForReady({ cwd });
        if (!current) return;
        const choices = availableProviders(snapshot.entries);
        setProviders(choices);
        setMessage(choices.length ? "" : "No selectable models on this host.");
      } catch {
        if (current) setMessage("Could not load providers from this host.");
      }
    }
    void discover();
    return () => {
      current = false;
    };
  }, [paseo, cwd, revision]);

  async function start() {
    if (!preview || checkout?.state !== "available" || !active.current || locked.current) return;
    locked.current = true;
    setBusy(true);
    setMessage("Checking task…");
    try {
      const latest = await show({
        projectId,
        key: task.key,
        requireWrite: true,
      });
      if (
        !active.current ||
        latest.idea ||
        latest.pending ||
        !latest.threads ||
        latest.threads.length ||
        latest.task.updatedAt !== task.updatedAt ||
        latest.task.status !== task.status ||
        latest.task.key !== task.key ||
        latest.task.title !== task.title ||
        latest.task.description !== task.description
      ) {
        throw Error();
      }
    } catch {
      setPreview(undefined);
      setMessage(
        "Could not verify this version. Refresh the task and preview again.",
      );
      locked.current = false;
      setBusy(false);
      return;
    }

    // Once creation is attempted, keep the launch locked even if the reply is lost.
    setMessage("Starting session…");
    try {
      const result = await launch({
        projectId,
        workspaceId: space.id,
        directory: cwd,
        task,
        provider,
        model,
        role,
        plan: planning.brief,
        preview: preview.prompt,
      });
      if (!active.current) return;
      if (result.state === "unconfirmed") {
        setMessage(
          "Delivery unconfirmed. Refresh and inspect the task and workspace before taking any further action.",
        );
        return;
      }
      setMessage(
        result.state === "linked"
          ? "Session linked."
          : "Session linked. Check the board status.",
      );
      await onStarted(result.threadId);
    } catch {
      setMessage(
        "Start blocked or unconfirmed. Check existing sessions and refresh the task. Do not repeat an uncertain launch.",
      );
    }
  }

  function button(
    label: string,
    action: () => void,
    chosen?: boolean,
    key = label,
  ) {
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityState={{ disabled: blocked }}
        aria-pressed={key === "Start assignment" ? undefined : chosen}
        onFocus={() => setFocused(key)}
        onBlur={() => setFocused(undefined)}
        disabled={blocked}
        onPress={action}
        style={{
          minHeight: 44,
          minWidth: 44,
          justifyContent: "center",
          borderWidth: 2,
          borderColor: focused === key
            ? (chosen ? colors.accentForeground : colors.foreground)
            : "transparent",
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderRadius: 10,
          opacity: blocked ? 0.55 : 1,
          backgroundColor: chosen ? colors.accent : colors.surface2,
        }}
      >
        <Text
          style={{
            color: chosen ? colors.accentForeground : colors.foreground,
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  const row = { flexDirection: "row", flexWrap: "wrap", gap: 8, minWidth: 0 } as const;
  const ink = { color: colors.foreground, lineHeight: 21 };
  const label = { color: colors.foreground, fontWeight: "700" as const, lineHeight: 20 };
  return (
    <View style={{ gap: 12, minWidth: 0, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface1 }}>
      {planning.error && <Text accessibilityRole="alert" style={ink}>{planning.error}</Text>}
      {proposed && (
        <Text style={ink}>
          Plan revision {planning.brief?.revision} · step {proposed.id} · {proposed.title}
          {"\n"}Workspace ID {space.id} · role {role} · provider {provider || "Unknown"} · model {model || "Unknown"}
          {"\n"}{targetMismatch ? "Match the confirmed plan or edit it and confirm again." : "Review the selected target before starting."}
        </Text>
      )}
      <Text style={label}>Agent role</Text>
      <View style={row}>
        {(Object.keys(roles) as Role[]).map((r) =>
          button(
            r[0].toUpperCase() + r.slice(1),
            () => {
              setRole(r);
              setPreview(undefined);
            },
            r === role,
            "role-" + r,
          ),
        )}
      </View>
      <Text style={ink}>
        {roles[role]} The role guides the prompt. Host permissions still apply.
      </Text>
      <Text style={label}>Provider on {host.label}</Text>
      <View style={row}>
        {providers.map((p) =>
          button(
            p.label,
            () => {
              selectProvider(p.id);
              selectModel("");
              setPreview(undefined);
            },
            provider === p.id,
            p.id,
          ),
        )}
        {button("Refresh providers", () => {
          setProviders([]);
          selectProvider("");
          selectModel("");
          setPreview(undefined);
          refresh((n) => n + 1);
        })}
      </View>
      {selected && (
        <>
          <Text style={label}>Model</Text>
          <View style={row}>
            {selected.models.map((m) =>
              button(
                m.label || m.id,
                () => {
                  selectModel(m.id);
                  setPreview(undefined);
                },
                model === m.id,
                m.id,
              ),
            )}
          </View>
        </>
      )}
      {provider === "grok" && <Text style={ink}>Use native Paseo for Grok. Background work cannot be verified.</Text>}
      {provider !== "grok" && !planning.error && !targetMismatch && selected?.models.some((m) => m.id === model) &&
        !preview &&
        button("Preview assignment", () => {
          setMessage("");
          setCheckout(undefined);
          const next = assignment(task, provider, model, role, planning.brief);
          if (unsafeNote(next.prompt)) {
            setMessage("Remove possible credentials from the task or plan before previewing.");
            return;
          }
          setPreview(next);
        })}
      {preview && (
        <>
          <View style={{ gap: 8, minWidth: 0, padding: 12, borderRadius: 12, backgroundColor: colors.surface0, borderWidth: 1, borderColor: colors.border }}>
            <Text selectable style={ink}>
              {preview.title}
              {"\n"}
              {preview.config.provider}
              {"\n"}
              {cwd}
            </Text>
            <Text selectable style={ink}>
              {preview.prompt}
            </Text>
          </View>
          <View style={row}>
            <Text style={ink}>
              Starting creates a session, attaches it to this task and requests
              In progress. Provider charges may apply.
            </Text>
            {button("Cancel", () => setPreview(undefined))}
            {checkout?.state === "available" ? (
              <>
                <Text style={ink}>
                  No Team Kit reservation. Check for other writers in Paseo before starting.
                </Text>
                {button("Start assignment", start, true)}
              </>
            ) : (
              <Text accessibilityLiveRegion="polite" style={ink}>
                {!checkout ? "Checking checkout…" :
                  checkout.state === "locked" ?
                    "Reservation in progress or interrupted. Cancel and preview again. If it persists, ask the host operator to check." :
                  checkout.state === "reserved" ?
                    "Checkout reserved. Check the original session in Paseo or choose a separate worktree." :
                    "Cannot verify checkout ownership. Check the workspace and preview again."}
                {owner && ("\n" + owner.key + " · " + owner.role + " · session " + owner.session + "\n" +
                  (owner.reason === "delivery" ? "Delivery unconfirmed. Verify the original thread before linking it." :
                   owner.reason === "background" ? "Background work has not been confirmed stopped." :
                   "The session is still open. Moving the task does not stop it."))}
              </Text>
            )}
          </View>
        </>
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={ink}>
          {message}
        </Text>
      )}
    </View>
  );
}
