import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  usePaseo,
  useRpc,
  useWorkspace,
  type PluginScreenProps,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { boardShow, type BoardTask } from "../shared/board";
import { assignment, availableProviders } from "./flow";

type Props = Pick<PluginScreenProps, "host" | "theme"> & {
  task: BoardTask;
  space: WorkspaceRef;
  onStarted: (agentId: string) => Promise<void>;
  disabled: boolean;
};

export function Assignment({
  task,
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
        task,
      ])}
      {...{ task, space, host, theme, onStarted, disabled }}
      projectId={workspace.projectId}
      cwd={workspace.directory}
    />
  );
}

function Picker({
  task,
  space,
  host,
  theme,
  onStarted,
  disabled,
  projectId,
  cwd,
}: Props & { projectId: string; cwd: string }) {
  const paseo = usePaseo();
  const show = useRpc(boardShow);
  const [providers, setProviders] = useState<
    ReturnType<typeof availableProviders>
  >([]);
  const [revision, refresh] = useState(0);
  const [provider, selectProvider] = useState("");
  const [model, selectModel] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof assignment>>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const active = useRef(false);
  const colors = theme.colors;
  const blocked = disabled || busy;
  const selected = providers.find((p) => p.id === provider);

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
    if (!preview || !active.current || locked.current) return;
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
    let id: string;
    try {
      const agent = await paseo.workspaces.ref(space).agents.create(preview);
      id = agent.id;
    } catch {
      setMessage(
        "Start unconfirmed. Check workspace sessions before trying again.",
      );
      return;
    }
    try {
      await onStarted(id);
      setMessage("Session started.");
    } catch {
      setMessage(
        "Session " + id + " started. Check the task link before continuing.",
      );
    }
  }

  function button(
    label: string,
    action: () => void,
    chosen = false,
    key = label,
  ) {
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityState={{ selected: chosen, disabled: blocked }}
        disabled={blocked}
        onPress={action}
        style={{
          padding: 10,
          borderRadius: 8,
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

  const row = { flexDirection: "row", flexWrap: "wrap", gap: 6 } as const;
  const ink = { color: colors.foreground };
  return (
    <View style={{ gap: 10 }}>
      <Text style={ink}>Provider on {host.label}</Text>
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
          <Text style={ink}>Model</Text>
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
      {selected?.models.some((m) => m.id === model) &&
        !preview &&
        button("Preview assignment", () => {
          setMessage("");
          setPreview(assignment(task, provider, model));
        })}
      {preview && (
        <>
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
          <View style={row}>
            {button("Cancel", () => setPreview(undefined))}
            {button("Start assignment", start, true)}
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
