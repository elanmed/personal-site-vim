import type { Motion } from "#src/client/cursor.ts";

export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export interface KeymapEntry {
  key: string;
  motion: Motion;
}

export const KEYMAP: KeymapEntry[] = [
  { key: "h", motion: "left" },
  { key: "j", motion: "down" },
  { key: "k", motion: "up" },
  { key: "l", motion: "right" },
  { key: "w", motion: "word-forward" },
  { key: "b", motion: "word-back" },
  { key: "e", motion: "word-end" },
  { key: "0", motion: "line-start" },
  { key: "^", motion: "line-first-non-blank" },
  { key: "$", motion: "line-end" },
  { key: "gg", motion: "document-start" },
  { key: "G", motion: "document-end" },
  { key: "Ctrl-D", motion: "half-page-down" },
  { key: "Ctrl-U", motion: "half-page-up" },
];

export type KeyResolution =
  | { kind: "motion"; motion: Motion }
  | { kind: "pending" }
  | { kind: "unmatched"; message: string };

export interface ResolveOptions {
  pending: string;
  label: string;
}

export function keyLabel(press: KeyPress): string {
  if (press.ctrlKey) {
    return `Ctrl-${press.key.toUpperCase()}`;
  }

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

function resolveLabel(label: string): KeyResolution {
  const entry = KEYMAP.find((keymapEntry) => keymapEntry.key === label);
  if (entry !== undefined) {
    return { kind: "motion", motion: entry.motion };
  }

  const waiting = KEYMAP.some((keymapEntry) =>
    keymapEntry.key.startsWith(label),
  );
  if (waiting) {
    return { kind: "pending" };
  }

  return { kind: "unmatched", message: `unknown key: ${label}` };
}
