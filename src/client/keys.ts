import { assertAtRuntime } from "#src/shared/asserts.ts";
import {
  COUNTED_MOTIONS,
  FIND_MOTIONS,
  MOTIONS,
  type FindMotion,
  type Motion,
} from "#src/client/cursor.ts";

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
  "find",
] as const;

export type KeymapGroup = (typeof KEYMAP_GROUPS)[number];

export type AppAction =
  "follow-link" | "toggle-theme" | "toggle-help" | "close-help";

export const REPEAT_ACTIONS = ["repeat-find", "repeat-find-reversed"] as const;

export type RepeatAction = (typeof REPEAT_ACTIONS)[number];

export type KeyAction = Motion | AppAction | FindMotion | RepeatAction;

export interface KeymapEntry {
  keys: string[];
  action: KeyAction | null;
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
    keys: ["gt"],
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
    keys: ["j", "gj", "ArrowDown"],
    action: "down",
    description: "move down one screen line",
    group: "move",
  },
  {
    keys: ["k", "gk", "ArrowUp"],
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
    keys: ["{"],
    action: "paragraph-back",
    description: "to the blank line above the paragraph",
    group: "move",
  },
  {
    keys: ["}"],
    action: "paragraph-forward",
    description: "to the blank line closing the paragraph",
    group: "move",
  },
  {
    keys: ["("],
    action: "sentence-back",
    description: "to the start of the current sentence",
    group: "move",
  },
  {
    keys: [")"],
    action: "sentence-forward",
    description: "to the start of the next sentence",
    group: "move",
  },
  {
    keys: ["+", "Enter"],
    action: "row-forward",
    description: "to the first non-blank character of the next line",
    group: "move",
  },
  {
    keys: ["-"],
    action: "row-back",
    description: "to the first non-blank character of the previous line",
    group: "move",
  },
  {
    keys: ["H"],
    action: "viewport-top",
    description: "to the top visible screen line",
    group: "move",
  },
  {
    keys: ["M"],
    action: "viewport-middle",
    description: "to the middle visible screen line",
    group: "move",
  },
  {
    keys: ["L"],
    action: "viewport-bottom",
    description: "to the bottom visible screen line",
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
    keys: ["ge"],
    action: "word-end-back",
    description: "to the end of the previous word",
    group: "word",
  },
  {
    keys: ["W"],
    action: "WORD-forward",
    description: "to the start of the next WORD",
    group: "word",
  },
  {
    keys: ["B"],
    action: "WORD-back",
    description: "to the start of the previous WORD",
    group: "word",
  },
  {
    keys: ["E"],
    action: "WORD-end",
    description: "to the end of the WORD",
    group: "word",
  },
  {
    keys: ["gE"],
    action: "WORD-end-back",
    description: "to the end of the previous WORD",
    group: "word",
  },
  {
    keys: ["0", "g0"],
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
    keys: ["$", "g$"],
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
    keys: ["g_"],
    action: "row-last-non-blank",
    description: "to the last non-blank character of the line",
    group: "line",
  },
  {
    keys: ["[count]"],
    action: null,
    description: "repeat a motion; [count]gg and [count]G go to line [count]",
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
    keys: ["Ctrl-F", "Space"],
    action: "page-down",
    description: "scroll a full screen down",
    group: "scroll",
  },
  {
    keys: ["Ctrl-B", "Backspace"],
    action: "page-up",
    description: "scroll a full screen up",
    group: "scroll",
  },
  {
    keys: ["zt"],
    action: "scroll-top",
    description: "scroll the cursor's screen line to the top",
    group: "scroll",
  },
  {
    keys: ["zz"],
    action: "scroll-middle",
    description: "scroll the cursor's screen line to the middle",
    group: "scroll",
  },
  {
    keys: ["zb"],
    action: "scroll-bottom",
    description: "scroll the cursor's screen line to the bottom",
    group: "scroll",
  },
  {
    keys: ["z<CR>"],
    action: "scroll-top-land",
    description: "scroll the cursor's screen line to the top, first non-blank",
    group: "scroll",
  },
  {
    keys: ["z."],
    action: "scroll-middle-land",
    description:
      "scroll the cursor's screen line to the middle, first non-blank",
    group: "scroll",
  },
  {
    keys: ["z-"],
    action: "scroll-bottom-land",
    description:
      "scroll the cursor's screen line to the bottom, first non-blank",
    group: "scroll",
  },
  {
    keys: ["gf"],
    action: "follow-link",
    description: "follow the link under the cursor",
    group: "links",
  },
  {
    keys: ["f"],
    action: "find-forward",
    description: "to the next matching character on the line",
    group: "find",
  },
  {
    keys: ["t"],
    action: "find-till-forward",
    description: "to just before the next matching character on the line",
    group: "find",
  },
  {
    keys: ["F"],
    action: "find-backward",
    description: "to the previous matching character on the line",
    group: "find",
  },
  {
    keys: ["T"],
    action: "find-till-backward",
    description: "to just after the previous matching character on the line",
    group: "find",
  },
  {
    keys: [";"],
    action: "repeat-find",
    description: "repeat the last find",
    group: "find",
  },
  {
    keys: [","],
    action: "repeat-find-reversed",
    description: "repeat the last find in the opposite direction",
    group: "find",
  },
];

const GROUP_HEADINGS: Record<KeymapGroup, string> = {
  app: "App",
  move: "Move",
  word: "Word",
  line: "Line",
  scroll: "Scroll",
  links: "Links",
  find: "Find",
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
  | { kind: "motion"; motion: Motion; count: number }
  | { kind: "find"; motion: FindMotion; char: string; count: number }
  | { kind: "repeat-find"; reverse: boolean; count: number }
  | { kind: "action"; action: AppAction }
  | { kind: "pending"; pending: string }
  | { kind: "cancelled" }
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
  if (press.key === " ") return "Space";
  if (press.key === "Escape") return "Esc";

  return press.key;
}

export function resolveKey(options: ResolveOptions): KeyResolution {
  const { pending, label } = options;
  const { countText, partial } = splitPending(pending);

  if (partial === "" && isDigit(label)) {
    if (label === "0" && countText === "") {
      return { kind: "motion", motion: "line-start", count: 1 };
    }
    return { kind: "pending", pending: countText + label };
  }

  const find = findAwaiting(partial);
  if (find !== null) return resolveFind({ motion: find, countText, label });

  const typed = partial + label;
  const combined = canonicalKey(typed);
  const binding = bindingFor(combined);
  if (binding !== undefined && binding.action !== null) {
    if (isFindMotion(binding.action)) {
      return { kind: "pending", pending: countText + typed };
    }
    return resolveBinding({ action: binding.action, countText });
  }

  const waiting = KEYMAP.some(
    (candidate) =>
      candidate.action !== null &&
      candidate.keys.some((key) => key.startsWith(typed)),
  );
  if (waiting) {
    return { kind: "pending", pending: countText + typed };
  }

  if (partial !== "") return resolveKey({ pending: "", label });
  return { kind: "unmatched", message: `unknown key: ${label}` };
}

export function pendingFindMotion(pending: string): FindMotion | null {
  return findAwaiting(splitPending(pending).partial);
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

function resolveBinding(options: {
  action: Motion | AppAction | RepeatAction;
  countText: string;
}): KeyResolution {
  const { action, countText } = options;

  if (isRepeatAction(action)) {
    return {
      kind: "repeat-find",
      reverse: action === "repeat-find-reversed",
      count: countFrom(countText),
    };
  }
  if (!isMotion(action)) return { kind: "action", action };

  if (action === "document-start" || action === "document-end") {
    if (countText === "") return { kind: "motion", motion: action, count: 1 };
    return {
      kind: "motion",
      motion: "line-address",
      count: countFrom(countText),
    };
  }
  if (countText !== "" && COUNTED_MOTIONS.has(action)) {
    return { kind: "motion", motion: action, count: countFrom(countText) };
  }

  return { kind: "motion", motion: action, count: 1 };
}

function countFrom(countText: string): number {
  return countText === "" ? 1 : Number(countText);
}

function bindingFor(keys: string): KeymapEntry | undefined {
  const canonical = canonicalKey(keys);

  return KEYMAP.find(
    (candidate) =>
      candidate.action !== null &&
      candidate.keys.some((key) => canonicalKey(key) === canonical),
  );
}

function canonicalKey(key: string): string {
  return key.replace("<CR>", "Enter");
}

function findAwaiting(partial: string): FindMotion | null {
  if (partial === "") return null;

  const binding = bindingFor(partial);
  if (binding === undefined || binding.action === null) return null;

  return isFindMotion(binding.action) ? binding.action : null;
}

function resolveFind(options: {
  motion: FindMotion;
  countText: string;
  label: string;
}): KeyResolution {
  const chars = Array.from(findChar(options.label));
  if (chars.length !== 1) return { kind: "cancelled" };

  const char = chars[0];
  assertAtRuntime(char !== undefined);

  return {
    kind: "find",
    motion: options.motion,
    char,
    count: countFrom(options.countText),
  };
}

function findChar(label: string): string {
  return label === "Space" ? " " : label;
}

function isFindMotion(action: KeyAction): action is FindMotion {
  return FIND_MOTIONS.some((motion) => motion === action);
}

function isRepeatAction(action: KeyAction): action is RepeatAction {
  return REPEAT_ACTIONS.some((repeat) => repeat === action);
}

function splitPending(pending: string): {
  countText: string;
  partial: string;
} {
  let index = 0;
  while (index < pending.length && isDigit(pending.charAt(index))) index++;

  return {
    countText: pending.slice(0, index),
    partial: pending.slice(index),
  };
}

function isDigit(text: string): boolean {
  return text.length === 1 && text >= "0" && text <= "9";
}

function isMotion(action: KeyAction): action is Motion {
  return MOTIONS.some((motion) => motion === action);
}
