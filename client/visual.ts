// Shared chrome for Team Kit surfaces. Host theme colors still paint text on
// host surfaces. These pairs are for Team Kit's own panels and stay stable so
// a later managed-execution branch can tint status without renaming controls.

export const chrome = {
  navy: "#11243a",
  navyDeep: "#0c192b",
  card: "#173049",
  raised: "#203854",
  line: "#3d5c78",
  edge: "#2c4a66",
  track: "#0c1928",
  mint: "#83f1ca",
  mintDeep: "#65dfc0",
  ink: "#102336",
  ice: "#e4f1ff",
  mist: "#c5d6ed",
  white: "#f7fbff",
  amber: "#ffc16f",
  amberSoft: "#ffd078",
  danger: "#ff9483",
  hold: "#ff9e89",
  review: "#d4b0fc",
  info: "#79bfff",
  todo: "#cee1f7",
  backlog: "#a2b0c5",
  cancel: "#efaab8",
  chip: "#e5edf6",
} as const;

export const statusColor = {
  backlog: chrome.backlog,
  todo: chrome.todo,
  in_progress: chrome.info,
  in_review: "#c2abff",
  done: chrome.mintDeep,
  on_hold: chrome.amber,
  canceled: chrome.cancel,
} as const;

export const row = {
  flexDirection: "row",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 8,
} as const;

export function pagePad(width: number) {
  if (width >= 1100) return 28;
  if (width >= 870) return 22;
  if (width >= 560) return 16;
  return 12;
}

type Tone = {
  foreground: string;
  foregroundMuted: string;
  surface0: string;
  surface1: string;
  surface2: string;
  border: string;
};

export function surface(c: Tone) {
  return {
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    minWidth: 0,
  } as const;
}

export function darkShell(padding = 16) {
  return {
    backgroundColor: chrome.navy,
    borderRadius: 16,
    padding,
    gap: 12,
    minWidth: 0,
    borderWidth: 1,
    borderColor: chrome.edge,
  } as const;
}

export function ring(on: boolean, color: string, idle = "transparent") {
  return { borderWidth: 2, borderColor: on ? color : idle } as const;
}

/** Inbox filters must change border width, not only color, when focused. */
export function band(focused: boolean, live: string, idle: string) {
  return {
    borderWidth: focused ? 3 : 1,
    borderColor: focused ? live : idle,
  } as const;
}

export function fieldChrome(
  c: Tone,
  focused: boolean,
  multiline = false,
) {
  return {
    color: c.foreground,
    backgroundColor: c.surface0,
    padding: 12,
    minHeight: multiline ? 96 : 46,
    textAlignVertical: multiline ? ("top" as const) : ("center" as const),
    borderRadius: 10,
    borderWidth: 2,
    borderColor: focused ? c.foreground : c.border,
    fontSize: 15,
    lineHeight: 21,
    maxWidth: "100%" as const,
  };
}
