import { useMemo, useState, useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import {
  useAgent,
  useAgents,
  type PluginScreenProps,
} from "@getpaseo/plugin/client";
import { activity, sessionTitle } from "./activity";
import type { BoardTask } from "../shared/board";
import { chrome, darkShell, ring } from "./visual";

type Ref = Extract<ReturnType<typeof useAgents>[number], { kind: "agent" }>;
type Props = Pick<PluginScreenProps, "host" | "navigation"> & {
  projectId: string;
  stamp: number;
  findLinks?: (input: {
    projectId: string;
    workspaceId: string;
    threadId: string;
  }) => Promise<Link[]>;
  workspaceId: string;
  refs: readonly Ref[];
  tasks: BoardTask[];
  locked: boolean;
  open: (key: string) => void;
};

// Orthographic projection of a box. (x,y) is the far corner of its top face.
function ControlButton({
  text,
  onPress,
}: {
  text: string;
  onPress: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        backgroundColor: chrome.raised,
        paddingHorizontal: 13,
        borderRadius: 10,
        minHeight: 44,
        justifyContent: "center",
        maxWidth: "100%",
        ...ring(focused, chrome.mint),
      }}
    >
      <Text style={{ color: chrome.ice, fontWeight: "600" }}>{text}</Text>
    </Pressable>
  );
}

function block(
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  t: string,
  l: string,
  r: string,
) {
  // Front walls meet beneath the nearest corner of the top.
  return (
    <View style={{ position: "absolute", left: x, top: y }}>
      <View
        style={{
          position: "absolute",
          left: -d,
          top: d / 2 + w / 4,
          width: w,
          height: h,
          backgroundColor: l,
          transform: [{ skewY: "26.565deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          left: w - d,
          top: w / 2 + d / 4,
          width: d,
          height: h,
          backgroundColor: r,
          transform: [{ skewY: "-26.565deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          left: -d / 2,
          top: (w - d) / 4,
          width: w,
          height: d,
          backgroundColor: t,
          transform: [{ skewY: "26.565deg" }, { skewX: "-45deg" }],
        }}
      />
    </View>
  );
}
type Link = Pick<BoardTask, "key" | "title" | "status"> & { idea?: boolean };
type Camera = { angle: number; zoom: number; focus: number; motion: boolean };
const seats = [
  [-68, -68],
  [68, -68],
  [-68, 68],
  [68, 68],
];
function rotate(x: number, y: number, angle: number) {
  for (let i = 0; i < angle; i++) [x, y] = [-y, x];
  return [x, y];
}
function location(i: number, c: Camera) {
  const [x, y] = rotate(seats[i][0], seats[i][1], c.angle);
  return [310 + x - y, 226 + (x + y) / 2];
}
type Palette = [string, string, string];
const oak: Palette = ["#ffd7a9", "#bc7855", "#e6a170"],
  steel: Palette = ["#728ba8", "#263954", "#3b5371"],
  snow: Palette = ["#f1f7ff", "#a7bad9", "#d2e4ff"];
function station(c: Camera, light: string, step: number) {
  const boxes: { depth: number; node: React.ReactNode }[] = [];
  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    paint: Palette,
  ) {
    const [a, b] = rotate(x, y, c.angle);
    const [u, v] = c.angle % 2 ? [d, w] : [w, d];
    const left = a - u / 2,
      back = b - v / 2;
    boxes.push({
      depth: a + b + z + h / 2,
      node: block(left - back, (left + back) / 2 - z - h, u, v, h, ...paint),
    });
  }
  add(0, 0, 0, 108, 100, 2, ["#47637b", "#293f55", "#384d68"]);
  add(0, -15, 2, 85, 38, 3, steel);
  for (const x of [-37, 37]) add(x, -15, 4, 5, 32, 27, steel);
  add(0, -15, 31, 88, 38, 5, oak);
  add(0, -25, 36, 17, 11, 3, steel);
  add(0, -25, 38, 4, 5, 13, steel);
  add(0, -25, 45, 46, 5, 28, steel);
  add(0, -22, 47, 42, 1, 24, ["#0f2036", "#0f2036", "#0f2036"]);
  for (let i = 0; i < 4; i++)
    add(-6 + i, -21, 65 - 5 * i, 14 + ((i + step) % 3) * 6, 1, 2, [
      light,
      light,
      light,
    ]);
  add(0, -3, 36, 27, 9, 2, steel);
  add(32, -14, 36, 7, 7, 10, snow);
  add(-33, -18, 36, 10, 9, 3, ["#92e6cd", "#63aca5", "#75cec1"]);
  add(0, 25, 2, 8, 8, 21, steel);
  add(0, 25, 22, 27, 26, 6, steel);
  add(0, 21, 28, 20, 16, 22, [light, "#6689a5", "#89a8bc"]);
  add(0, 18, 50 + step, 25, 24, 22, snow);
  add(0, 5, 55 + step, 21, 2, 12, steel);
  for (const x of [-6, 6]) add(x, 3, 59 + step, 3, 2, 5, [light, light, light]);
  for (const x of [-13, 13]) {
    add(x, 18, 56 + step, 4, 8, 11, [light, light, light]);
    add(x, 9, 37 + (x > 0 ? step : 1 - step), 6, 18, 6, snow);
  }
  add(0, 38, 25, 26, 5, 22, steel);
  add(0, 39, 44, 25, 5, 3, [light, light, light]);
  return boxes
    .sort((a, b) => a.depth - b.depth)
    .map((b, i) => (
      <View key={i} style={{ position: "absolute", left: 0, top: 0 }}>
        {b.node}
      </View>
    ));
}
function Room({
  camera: c,
  children,
}: {
  camera: Camera;
  children: React.ReactNode;
}) {
  const [width, size] = useState(620);
  const scale = Math.min(width / 620, 1.55);
  const [x, y] = location(c.focus, c);
  const height = 410 * scale;
  return (
    <View
      onLayout={(e) => size(e.nativeEvent.layout.width)}
      style={{
        height,
        overflow: "hidden",
        backgroundColor: "#102136",
        borderRadius: 14,
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 620,
          height: 410,
          left: width / 2 - 310 + (c.zoom > 1 ? (310 - x) * c.zoom * scale : 0),
          top: height / 2 - 205 + (c.zoom > 1 ? (226 - y) * c.zoom * scale : 0),
          transform: [{ scale: scale * c.zoom }],
        }}
      >
        {block(310, 76, 300, 300, 13, "#304860", "#20334f", "#122c47")}
        {block(310, 67, 300, 300, 9, "#57728b", "#73a6bf", "#53779a")}
        {Array.from({ length: 6 }, (_, i) =>
          Array.from({ length: 6 }, (_, j) => (
            <View key={i + "-" + j} style={{ position: "absolute" }}>
              {block(
                310 + (i - j) * 50,
                66 + (i + j) * 25,
                49,
                49,
                1,
                (i + j) % 2 ? "#405b75" : "#45627d",
                "#3f5873",
                "#3f5873",
              )}
            </View>
          )),
        )}
        {block(310, 7, 300, 6, 60, "#749bbb", "#253f5e", "#6084a6")}
        {block(310, 7, 6, 300, 60, "#96b7cb", "#6b8da6", "#30506d")}
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ position: "absolute" }}>
            {block(
              302 - 56 * i,
              17 + 28 * i,
              2,
              48,
              38,
              "#a5e5ff",
              "#7bb9e1",
              "#78b4d4",
            )}
            {block(
              322 + 56 * i,
              18 + 28 * i,
              48,
              2,
              37,
              "#456083",
              i === 2 ? "#5ad8bd" : "#416181",
              "#7ab3d3",
            )}
            {block(
              323 + 56 * i,
              22 + 28 * i,
              46,
              2,
              2,
              "#87e2eb",
              "#87e2eb",
              "#78b4d4",
            )}
          </View>
        ))}
        {[0, 1].map((i) => (
          <View key={i} style={{ position: "absolute" }}>
            {block(
              44 + 532 * i,
              193,
              14,
              14,
              16,
              "#ffc093",
              "#ba795c",
              "#eb9566",
            )}
            {block(
              44 + 532 * i,
              171,
              19,
              19,
              23,
              "#93eabe",
              "#3e9084",
              "#5bb99a",
            )}
            {block(
              44 + 532 * i,
              157,
              12,
              12,
              16,
              "#b4f3ac",
              "#66be8a",
              "#87ce99",
            )}
          </View>
        ))}
        {children}
      </View>
    </View>
  );
}
function Avatar({
  camera,
  light,
  running,
}: {
  camera: Camera;
  light: string;
  running: boolean;
}) {
  const [step, move] = useState(0);
  useEffect(() => {
    if (!camera.motion || !running) return;
    const t = setInterval(() => move((i) => 1 - i), 650);
    return () => clearInterval(t);
  }, [camera.motion, running]);
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: 90, top: 108 }}
    >
      {station(camera, light, step)}
    </View>
  );
}
function Desk({
  agent,
  host,
  workspaceId,
  tasks,
  open,
  locked,
  navigation,
  now,
  camera,
  seat = 0,
  select,
  projectId,
  stamp,
  findLinks,
}: Props & {
  camera?: Camera;
  seat?: number;
  select?: (n: number) => void;
  agent: Extract<Ref, { kind: "agent" }>;
  now: number;
}) {
  const s = useAgent(agent);
  const [links, setLinks] = useState<Link[] | null>();
  const valid =
    !!s && s.id === agent.id && !!activity(s, host.id, workspaceId, now);
  useEffect(() => {
    let active = true;
    if (!valid || !findLinks) {
      setLinks(undefined);
      return;
    }
    findLinks({ projectId, workspaceId, threadId: agent.id }).then(
      (v) => {
        if (active) setLinks(v);
      },
      () => {
        if (active) setLinks(null);
      },
    );
    return () => {
      active = false;
    };
  }, [agent.id, valid, stamp, projectId, workspaceId, !!findLinks]);
  if (!s || !valid) return null;
  const a = activity(s, host.id, workspaceId, now);
  if (!a) return null;
  const matches: Link[] = tasks.filter((t) => t.key === a.task);
  for (const link of links ?? [])
    if (!matches.some((t) => t.key === link.key)) matches.push(link);
  const task = matches[0];
  const state =
    a.note === "Awaiting permission"
      ? "Permission needed"
      : a.status === "unknown"
        ? a.note
        : a.status;
  const light =
    a.status === "error"
      ? "#ff9483"
      : state === "Permission needed"
        ? "#ffd078"
        : a.status === "running"
          ? "#65f3c6"
          : a.status === "unknown"
            ? "#a3b4cc"
            : "#94c4ff";
  const title = sessionTitle(s.title, a.name + " · " + a.role);
  if (camera) {
    const [x, y] = location(seat, camera);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${seat + 1} ${a.name} · ${task?.key ?? state}. Inspect ${title}, ${state}`}
        onPress={() => select?.(seat)}
        style={{
          position: "absolute",
          left: x - 90,
          top: y - 108,
          width: 180,
          height: 161,
          zIndex: y,
        }}
      >
        <Avatar
          camera={camera}
          light={light}
          running={a.status === "running" && state !== "Permission needed"}
        />
        <View
          style={{
            position: "absolute",
            top: 0,
            alignSelf: "center",
            backgroundColor: "#0a172b",
            borderRadius: 8,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderWidth: camera.focus === seat ? 2 : 1,
            borderColor: camera.focus === seat ? light : "#55718a",
          }}
        >
          <Text
            numberOfLines={1}
            style={{ backgroundColor: "#0a172b", color: light, fontWeight: "700", fontSize: 13 }}
          >
            {seat + 1} {a.name} · {task?.key ?? state}
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: 204,
        minWidth: 0,
        backgroundColor: chrome.card,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: chrome.edge,
        overflow: "hidden",
      }}
    >
      <Pressable
        accessibilityRole="button"
        disabled={!navigation}
        onPress={() =>
          navigation?.openAgent({ serverId: host.id, agentId: agent.id })
        }
        style={({ pressed }) => ({ padding: 12, opacity: pressed ? 0.7 : 1 })}
      >
        <Text
          style={{
            color: light,
            fontSize: 12,
            fontWeight: "700",
            textTransform: "capitalize",
          }}
        >
          {seat + 1} {state} · {a.elapsed}
        </Text>

        <Text
          numberOfLines={1}
          style={{ color: chrome.white, fontWeight: "700", fontSize: 15, lineHeight: 20 }}
        >
          {title}
        </Text>
        <Text style={{ color: chrome.mist, fontSize: 12, lineHeight: 16, marginTop: 4 }}>
          {a.name} / Open thread ↗
        </Text>
      </Pressable>
      {(matches.length ? matches : [undefined]).map((t) => (
        <Pressable
          key={t?.key ?? "empty"}
          disabled={!t || locked}
          accessibilityState={{ disabled: !t || locked }}
          accessibilityRole={t ? "button" : "text"}
          onPress={() => {
            if (t && !locked) open(t.key);
          }}
          style={{
            padding: 12,
            minHeight: 52,
            backgroundColor: chrome.raised,
            justifyContent: "center",
          }}
        >
          <Text
            numberOfLines={2}
            style={{ color: t ? chrome.mint : chrome.mist, fontSize: 13, lineHeight: 18 }}
          >
            {t
              ? t.key + "  ·  " + t.title
              : links === null
                ? "Links unavailable"
                : findLinks && !links
                  ? "Checking links…"
                  : a.task === "Task unlinked"
                    ? "No task linked"
                    : "Task unavailable"}
          </Text>
          {!!t && (
            <Text style={{ color: chrome.mist, fontSize: 12, lineHeight: 16, marginTop: 4 }}>
              {t.idea ? "Proposal · " : ""}
              {t.status?.replace(/_/g, " ")}
            </Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}
export function Office(input: Props) {
  const findLinks = useMemo(() => {
    const fetch = input.findLinks;
    if (!fetch) return undefined;
    const requests = new Map<string, Promise<Link[]>>();
    return (q: Parameters<typeof fetch>[0]) => {
      const key = JSON.stringify(q);
      const pending = requests.get(key) ?? fetch(q);
      requests.set(key, pending);
      return pending;
    };
  }, [input.stamp, input.workspaceId, input.projectId, !!input.findLinks]);
  const props = { ...input, findLinks };

  const [expanded, toggle] = useState(true);
  const [camera, setCamera] = useState<Camera>({
    angle: 0,
    zoom: 1,
    focus: 0,
    motion: false,
  });
  const preference = useMemo(() => {
    const host = globalThis as {
      matchMedia?: (query: string) => {
        matches: boolean;
        addEventListener?: (event: "change", listener: () => void) => void;
        removeEventListener?: (event: "change", listener: () => void) => void;
      };
    };
    return host.matchMedia?.("(prefers-reduced-motion: reduce)");
  }, []);
  useEffect(() => {
    if (!camera.motion || !preference) return;
    const pause = () => {
      if (preference.matches) setCamera(c => ({ ...c, motion: false }));
    };
    preference.addEventListener?.("change", pause);
    pause();
    return () => preference.removeEventListener?.("change", pause);
  }, [camera.motion, preference]);
  const [map, setMap] = useState(true);
  const [page, turn] = useState(0);
  const [, tick] = useState(0);
  const agents = [
    ...new Map(
      props.refs
        .filter((r) => r.kind === "agent" && r.hostId === props.host.id && r.id)
        .map((r) => [r.id, r]),
    ).values(),
  ];
  const pages = Math.ceil(agents.length / 4);
  const current = Math.min(page, pages - 1);
  useEffect(() => {
    if (!expanded || !pages) return;
    const timer = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, [expanded, pages]);
  if (!pages) return null;
  return (
    <View
      style={darkShell(12)}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => toggle(!expanded)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 5,
          minHeight: 44,
        }}
      >
        <Text
          style={{ color: chrome.white, fontWeight: "700", fontSize: 20, lineHeight: 26, flex: 1 }}
        >
          Team office
        </Text>
        <Text style={{ color: chrome.mint }}>
          {expanded ? "Hide" : "Show"} · {agents.length}
        </Text>
      </Pressable>
      {expanded && (
        <>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <ControlButton text={map ? "Compact view" : "Show room"} onPress={() => setMap(!map)} />
            {map && (
              <>
                <ControlButton
                  text="Rotate ↻"
                  onPress={() => setCamera({ ...camera, angle: (camera.angle + 1) % 4 })}
                />
                <ControlButton
                  text={camera.zoom === 1 ? "Zoom in" : "Fit room"}
                  onPress={() => setCamera({ ...camera, zoom: camera.zoom === 1 ? 1.65 : 1 })}
                />
                <ControlButton
                  text={camera.motion ? "Pause motion" : "Animate"}
                  onPress={() => {
                    if (!camera.motion && preference?.matches) return;
                    setCamera({ ...camera, motion: !camera.motion });
                  }}
                />
              </>
            )}
          </View>
          {map && (
            <Room camera={camera}>
              {agents.slice(current * 4, current * 4 + 4).map((agent, seat) => (
                <Desk
                  {...props}
                  key={agent.id}
                  agent={agent}
                  camera={camera}
                  seat={seat}
                  select={(focus) =>
                    setCamera({ ...camera, focus, zoom: 1.65 })
                  }
                  now={Date.now()}
                />
              ))}
            </Room>
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {agents
              .slice(current * 4, current * 4 + 4)
              .map(
                (agent, seat) =>
                  agent.kind === "agent" && (
                    <Desk
                      {...props}
                      key={agent.id}
                      seat={seat}
                      agent={agent}
                      now={Date.now()}
                    />
                  ),
              )}
          </View>
        </>
      )}
      {expanded && pages > 1 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setCamera({ ...camera, focus: 0, zoom: 1 });
            turn((current + 1) % pages);
          }}
          style={{ padding: 12, minHeight: 44, justifyContent: "center" }}
        >
          <Text style={{ color: chrome.mint, fontWeight: "700" }}>
            Floor {current + 1} of {pages} · Next floor →
          </Text>
        </Pressable>
      )}
    </View>
  );
}
