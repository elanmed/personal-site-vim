import { useEffect } from "@tanstack/redact";
import { clampMdCursor, type MdCursor } from "#src/client/cursor.ts";
import { loadMdCursor } from "#src/client/cursor-storage.ts";
import type { GridAction } from "#src/client/grid-state.ts";
import type { GridStore } from "#src/client/grid-store.ts";
import type { MdRow } from "#src/shared/types.ts";

type CursorModeAction = Extract<GridAction, { type: "cursor-mode" }>;

interface CursorModeStorage {
  getItem(key: string): string | null;
}

interface CursorModeInput {
  coarsePointer: boolean;
  mdRows: MdRow[];
  storage: CursorModeStorage;
}

export function mdCursorForPointer({
  coarsePointer,
  mdRows,
  storage,
}: CursorModeInput): MdCursor | null {
  return coarsePointer
    ? null
    : clampMdCursor(mdRows, {
        mdCursor: loadMdCursor({ storage }),
      });
}

export function cursorModeAction(input: CursorModeInput): CursorModeAction {
  return { type: "cursor-mode", mdCursor: mdCursorForPointer(input) };
}

interface UseGridCursorModeOptions extends CursorModeInput {
  store: GridStore;
}

export function useGridCursorMode({
  coarsePointer,
  mdRows,
  storage,
  store,
}: UseGridCursorModeOptions): void {
  useEffect(() => {
    store.dispatch(cursorModeAction({ coarsePointer, mdRows, storage }));
  }, [coarsePointer, mdRows, storage, store]);
}
