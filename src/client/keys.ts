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
  throw new Error("not implemented");
}

export function resolveKey(options: ResolveOptions): KeyResolution {
  throw new Error("not implemented");
}
