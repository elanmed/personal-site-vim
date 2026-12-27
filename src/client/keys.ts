import { MOTIONS, type Motion } from "#src/client/cursor.ts";

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export const KEYMAP_GROUPS = [
  "app",
  "move",
  "word",
  "line",
  "scroll",
  "links",
] as const;

export type KeymapGroup = (typeof KEYMAP_GROUPS)[number];

export type AppAction =
  "follow-link" | "toggle-theme" | "toggle-help" | "close-help";

export type KeyAction = Motion | AppAction;

export interface KeymapEntry {
  keys: string[];
  action: KeyAction;
  description: string;
  group: KeymapGroup;
}

export const KEYMAP: KeymapEntry[] = [
  {
    keys: ["Esc"],
    action: "close-help",
    description: "close the help dialog",
    group: "app",
  },
  {
    keys: ["t"],
    action: "toggle-theme",
    description: "toggle the light and dark theme",
    group: "app",
  },
  {
    keys: ["?"],
    action: "toggle-help",
    description: "toggle the help dialog",
    group: "app",
  },
  {
    keys: ["h", "ArrowLeft"],
    action: "left",
    description: "move left one character",
    group: "move",
  },
  {
    keys: ["j", "ArrowDown"],
    action: "down",
    description: "move down one screen line",
    group: "move",
  },
  {
    keys: ["k", "ArrowUp"],
    action: "up",
    description: "move up one screen line",
    group: "move",
  },
  {
    keys: ["l", "ArrowRight"],
    action: "right",
    description: "move right one character",
    group: "move",
  },
  {
    keys: ["w"],
    action: "word-forward",
    description: "to the start of the next word",
    group: "word",
  },
  {
    keys: ["b"],
    action: "word-back",
    description: "to the start of the previous word",
    group: "word",
  },
  {
    keys: ["e"],
    action: "word-end",
    description: "to the end of the word",
    group: "word",
  },
  {
    keys: ["0"],
    action: "line-start",
    description: "to the start of the screen line",
    group: "line",
  },
  {
    keys: ["^"],
    action: "line-first-non-blank",
    description: "to the first non-blank character of the line",
    group: "line",
  },
  {
    keys: ["$"],
    action: "line-end",
    description: "to the end of the screen line",
    group: "line",
  },
  {
    keys: ["gg"],
    action: "document-start",
    description: "to the first line",
    group: "line",
  },
  {
    keys: ["G"],
    action: "document-end",
    description: "to the last line",
    group: "line",
  },
  {
    keys: ["Ctrl-D"],
    action: "half-page-down",
    description: "scroll half a screen down",
    group: "scroll",
  },
  {
    keys: ["Ctrl-U"],
    action: "half-page-up",
    description: "scroll half a screen up",
    group: "scroll",
  },
  {
    keys: ["gf"],
    action: "follow-link",
    description: "follow the link under the cursor",
    group: "links",
  },
];

const GROUP_HEADINGS: Record<KeymapGroup, string> = {
  app: "App",
  move: "Move",
  word: "Word",
  line: "Line",
  scroll: "Scroll",
  links: "Links",
};

export interface KeymapGroupSection {
  group: KeymapGroup;
  heading: string;
  entries: KeymapEntry[];
}

export function groupKeymap(): KeymapGroupSection[] {
  return KEYMAP_GROUPS.map((group) => ({
    group,
    heading: GROUP_HEADINGS[group],
    entries: KEYMAP.filter((entry) => entry.group === group),
  }));
}

export type KeyResolution =
  | { kind: "motion"; motion: Motion }
  | { kind: "action"; action: AppAction }
  | { kind: "pending" }
  | { kind: "unmatched"; message: string };

export interface ResolveOptions {
  pending: string;
  label: string;
}

const MODIFIER_KEYS = new Set([
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Fn",
]);

export function isIgnoredPress(press: KeyPress): boolean {
  return MODIFIER_KEYS.has(press.key) || press.metaKey || press.altKey;
}

export function keyLabel(press: KeyPress): string {
  if (press.ctrlKey) {
    return `Ctrl-${press.key.toUpperCase()}`;
  }
  if (press.key === "Escape") return "Esc";

  return press.key;
}

export function resolveKey(options: ResolveOptions): KeyResolution {
  const { pending, label } = options;

  if (pending !== "") {
    const resolved = resolveLabel(pending + label);
    if (resolved.kind !== "unmatched") {
      return resolved;
    }
  }

  return resolveLabel(label);
}

export function resolveHelpKey(
  label: string,
): "close-help" | "toggle-help" | null {
  const resolution = resolveKey({ pending: "", label });
  if (resolution.kind !== "action") return null;
  if (
    resolution.action !== "close-help" &&
    resolution.action !== "toggle-help"
  ) {
    return null;
  }
  return resolution.action;
}

function resolveLabel(label: string): KeyResolution {
  for (const entry of KEYMAP) {
    if (!entry.keys.includes(label)) continue;

    return isMotion(entry.action)
      ? { kind: "motion", motion: entry.action }
      : { kind: "action", action: entry.action };
  }

  const waiting = KEYMAP.some((entry) =>
    entry.keys.some((key) => key.startsWith(label)),
  );
  if (waiting) {
    return { kind: "pending" };
  }

  return { kind: "unmatched", message: `unknown key: ${label}` };
}

function isMotion(action: KeyAction): action is Motion {
  return MOTIONS.some((motion) => motion === action);
}
