import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import {
  useWorkspace,
  type PluginScreenProps,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";

import type { CapacityReport } from "../shared/board";
import { reportTime } from "./capacity";
import { band, chrome, darkShell } from "./visual";

const mint = chrome.mint;
const navy = chrome.navy;
const ice = chrome.ice;

export type AttentionItem = {
  space: WorkspaceRef;
  projectId: string;
  projectName: string;
  permissions: number;
  errors: number;
  threads?: readonly ReactNode[];
};

type Tally = {
  permissions: number;
  errors: number;
  workspaceId: string;
  projectId: string;
  workspace: string;
};

function FilterButton({
  name,
  selected,
  onPress,
}: {
  name: "All" | "Permissions" | "Errors";
  selected: boolean;
  onPress: () => void;
}) {
  const [focus, set] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={"Show " + name.toLowerCase()}
      aria-pressed={selected}
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      onPress={onPress}
      style={{
        minHeight: 44,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        justifyContent: "center",
        backgroundColor: selected ? mint : "transparent",
        ...band(focus, focus && !selected ? mint : ice, ice),
      }}
    >
      <Text
        style={{
          color: selected ? navy : ice,
          fontWeight: "700",
          fontSize: 13,
        }}
      >
        {name}
      </Text>
    </Pressable>
  );
}

function count(value: number) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function phrase(value: number, singular: string, plural: string) {
  return value + " " + (value === 1 ? singular : plural);
}

function rowKey(item: AttentionItem) {
  return item.projectId + "/" + item.space.id;
}

function same(current: Tally | null | undefined, tally: Tally | null) {
  if (current === undefined) return false;
  if (current === null || tally === null) return current === tally;
  return (
    current.permissions === tally.permissions &&
    current.errors === tally.errors &&
    current.workspaceId === tally.workspaceId &&
    current.projectId === tally.projectId &&
    current.workspace === tally.workspace
  );
}

/** Same gate as the project picker. Kept local so this file does not import Projects. */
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

function Probe({
  host,
  item,
  report,
}: {
  host: PluginScreenProps["host"];
  item: AttentionItem;
  report: (id: string, tally: Tally | null) => void;
}) {
  const w = useWorkspace(item.space);
  const permissions = count(item.permissions);
  const errors = count(item.errors);
  const id = rowKey(item);
  const projectId = item.projectId;
  const tally: Tally | null =
    w &&
    w.id === item.space.id &&
    w.hostId === host.id &&
    w.projectId === projectId &&
    eligible(w, host.id)
      ? {
          permissions,
          errors,
          workspaceId: w.id,
          projectId,
          workspace: w.title || w.name,
        }
      : null;
  const ready = tally !== null;
  const workspaceId = tally?.workspaceId ?? "";
  const workspace = tally?.workspace ?? "";
  useEffect(() => {
    report(
      id,
      ready
        ? { permissions, errors, workspaceId, projectId, workspace }
        : null,
    );
  }, [errors, id, permissions, projectId, ready, report, workspace, workspaceId]);
  useEffect(() => () => report(id, null), [id, report]);
  return null;
}

function AttentionRow({
  theme,
  item,
  open,
  enter,
  narrow,
}: {
  theme: PluginScreenProps["theme"];
  item: AttentionItem;
  open: Tally;
  enter: (workspaceId: string, projectId: string) => void;
  narrow: boolean;
}) {
  const c = theme.colors;
  const [focus, set] = useState(false);
  const threads = item.threads ?? [];
  return (
    <View
      style={{
        minHeight: 56,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surface1,
        gap: 8,
        borderLeftWidth: 4,
        borderLeftColor: open.permissions > 0 ? chrome.amber : chrome.danger,
        minWidth: 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        onPress={() => enter(open.workspaceId, open.projectId)}
        style={({ pressed }) => ({
          minHeight: 44,
          padding: 8,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: focus ? c.foreground : "transparent",
          backgroundColor: pressed ? c.surface2 : c.surface1,
          flexDirection: narrow ? "column" : "row",
          alignItems: narrow ? "stretch" : "center",
          gap: 8,
        })}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text numberOfLines={1} style={{ color: c.foreground, fontSize: 16, fontWeight: "700" }}>
            {item.projectName}
          </Text>
          <Text numberOfLines={2} style={{ color: c.foregroundMuted, fontSize: 13, lineHeight: 18 }}>
            {open.workspace}
          </Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {open.permissions > 0 && (
            <Text style={{ color: c.foreground, fontWeight: "800", fontSize: 13 }}>
              {phrase(open.permissions, "permission", "permissions")}
            </Text>
          )}
          {open.errors > 0 && (
            <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 13 }}>
              {phrase(open.errors, "error", "errors")}
            </Text>
          )}
        </View>
        <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 13 }}>
          Open workspace
        </Text>
      </Pressable>
      {threads.length > 0 && <View style={{ gap: 8 }}>{threads}</View>}
    </View>
  );
}

export function AttentionInbox({
  host,
  theme,
  items,
  exhausted,
  enter,
}: {
  host: PluginScreenProps["host"];
  theme: PluginScreenProps["theme"];
  items: readonly AttentionItem[];
  exhausted: CapacityReport[];
  enter: (workspaceId: string, projectId: string) => void;
}) {
  const [width, setWidth] = useState(0);
  const [view, setView] = useState<"All" | "Permissions" | "Errors">("All");
  const [verified, setVerified] = useState<ReadonlyMap<string, Tally | null>>(() => new Map());
  const narrow = width > 0 && width < 560;
  const report = useCallback((id: string, tally: Tally | null) => {
    setVerified((prev) => {
      const current = prev.has(id) ? (prev.get(id) ?? null) : undefined;
      if (same(current, tally)) return prev;
      const next = new Map(prev);
      next.set(id, tally);
      return next;
    });
  }, []);
  const ranked = [...items].sort((a, b) => {
    const group = (item: AttentionItem) =>
      count(item.permissions) > 0 ? 0 : count(item.errors) > 0 ? 1 : 2;
    return (
      group(a) - group(b) ||
      count(b.permissions) - count(a.permissions) ||
      count(b.errors) - count(a.errors) ||
      a.projectName.localeCompare(b.projectName) ||
      a.space.id.localeCompare(b.space.id)
    );
  });
  const live = new Set(ranked.map(rowKey));
  const open = (item: AttentionItem) => {
    const tally = verified.get(rowKey(item));
    return tally && live.has(rowKey(item)) ? tally : null;
  };
  const permissions = ranked.filter((item) => (open(item)?.permissions ?? 0) > 0);
  const errors = ranked.filter((item) => {
    const tally = open(item);
    return !!tally && tally.permissions === 0 && tally.errors > 0;
  });
  let permissionTotal = 0;
  let errorTotal = 0;
  for (const [id, tally] of verified) {
    if (!live.has(id) || !tally) continue;
    permissionTotal += tally.permissions;
    errorTotal += tally.errors;
  }
  const settled = ranked.every((item) => verified.has(rowKey(item)));
  // Attention rows are already scoped to one host by their parent, so the
  // host id is fixed for this list; the project id keeps its groups separate.
  const hostId = host.id;
  type ProjectGroup = {
    key: string;
    projectId: string;
    name: string;
    label: string;
    items: AttentionItem[];
    hasPermission: boolean;
  };
  const projectGroups = new Map<string, ProjectGroup>();
  for (const item of ranked) {
    if (!open(item)) continue;
    const key = hostId + "\u0000" + item.projectId;
    let group = projectGroups.get(key);
    if (!group) {
      group = {
        key,
        projectId: item.projectId,
        name: item.projectName,
        label: item.projectName,
        items: [],
        hasPermission: false,
      };
      projectGroups.set(key, group);
    }
    group.items.push(item);
    if ((open(item)?.permissions ?? 0) > 0) group.hasPermission = true;
  }
  const nameCounts = new Map<string, number>();
  for (const group of projectGroups.values()) {
    nameCounts.set(group.name, (nameCounts.get(group.name) ?? 0) + 1);
  }
  for (const group of projectGroups.values()) {
    if ((nameCounts.get(group.name) ?? 0) > 1) {
      group.label = group.name + " (" + group.projectId + ")";
    }
    group.items.sort((a, b) => {
      const ap = (open(a)?.permissions ?? 0) > 0 ? 0 : 1;
      const bp = (open(b)?.permissions ?? 0) > 0 ? 0 : 1;
      return (
        ap - bp ||
        count(b.permissions) - count(a.permissions) ||
        count(b.errors) - count(a.errors) ||
        a.space.id.localeCompare(b.space.id)
      );
    });
  }
  const groups = [...projectGroups.values()].sort(
    (a, b) =>
      (a.hasPermission ? 0 : 1) - (b.hasPermission ? 0 : 1) ||
      a.name.localeCompare(b.name) ||
      a.projectId.localeCompare(b.projectId),
  );
  return (
    <View
      accessibilityLabel="Attention"
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        setWidth((current) => (current === next ? current : next));
      }}
      style={{
        ...darkShell(narrow ? 12 : 16),
        backgroundColor: navy,
      }}
    >
      {ranked.map((item) => (
        <Probe key={rowKey(item)} host={host} item={item} report={report} />
      ))}
      <Text accessibilityRole="header" style={{ color: ice, fontSize: 20, fontWeight: "800" }}>
        Attention
      </Text>
      <Text style={{ color: mint, fontWeight: "700", fontSize: 13 }}>
        {settled
          ? phrase(permissionTotal, "permission", "permissions") +
            " · " +
            phrase(errorTotal, "error", "errors")
          : "Checking attention"}
      </Text>
      {view === "All" && exhausted.length > 0 && (
        <View
          accessibilityLiveRegion="polite"
          style={{
            gap: 6,
            padding: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: chrome.amber,
            backgroundColor: "#1c3048",
          }}
        >
          <Text style={{ color: chrome.amberSoft, fontWeight: "700" }}>Quota exhausted on this host</Text>
          {exhausted.map((r, i) => (
            <Text key={i} style={{ color: ice }}>{r.provider} · {reportTime(r)}</Text>
          ))}
          <Text style={{ color: ice }}>
            Check Paseo Usage for the affected account. Record unfinished work and verified checks in the task handoff. Confirm the previous writer stopped before replacing it.
          </Text>
        </View>
      )}
      {settled && !permissions.length && !errors.length && !exhausted.length && (
        <Text style={{ color: ice, fontSize: 15, lineHeight: 21 }}>No attention on this host.</Text>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["All", "Permissions", "Errors"] as const).map((name) => (
          <FilterButton
            key={name}
            name={name}
            selected={view === name}
            onPress={() => setView(name)}
          />
        ))}
      </View>
      <Text accessibilityLiveRegion="polite" style={{ color: ice, fontSize: 13 }}>
        {view === "Permissions"
          ? "Showing permissions"
          : view === "Errors"
            ? "Showing errors"
            : "Showing all"}
      </Text>
      {groups.map((group) => {
        const rows = group.items.filter((item) => {
          const tally = open(item);
          if (!tally) return false;
          if (view === "Permissions") return tally.permissions > 0;
          if (view === "Errors") return tally.permissions === 0 && tally.errors > 0;
          return true;
        });
        if (!rows.length) return null;
        return (
          <View
            key={group.key}
            style={{ gap: 8 }}
          >
            <Text
              accessibilityRole="header"
              style={{ color: ice, fontWeight: "700", fontSize: 13 }}
            >
              {group.label}
            </Text>
            {rows.map((item) => {
              const tally = open(item);
              return tally ? (
                <AttentionRow
                  key={rowKey(item)}
                  theme={theme}
                  item={item}
                  open={tally}
                  enter={enter}
                  narrow={narrow}
                />
              ) : null;
            })}
          </View>
        );
      })}
      <Text style={{ color: ice, fontSize: 13, lineHeight: 18 }}>
        Open the original thread in Paseo to decide. Team Kit does not resolve
        it.
      </Text>
    </View>
  );
}
