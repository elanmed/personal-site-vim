import { useEffect, useSyncExternalStore } from "@tanstack/redact";
import type { GridAction } from "#src/client/grid-state.ts";
import type { GridStore } from "#src/client/grid-store.ts";
import type { Visitor } from "#src/client/visitor.ts";
import type { MdRow } from "#src/shared/types.ts";

type CursorModeAction = Extract<GridAction, { type: "cursor-mode" }>;

export function cursorModeAction(
  visitor: Visitor,
  options: { mdRows: MdRow[] },
): CursorModeAction {
  return { type: "cursor-mode", mdCursor: visitor.loadCursor(options) };
}

interface UseGridCursorModeOptions {
  mdRows: MdRow[];
  visitor: Visitor;
  store: GridStore;
}

export function useGridCursorMode({
  mdRows,
  visitor,
  store,
}: UseGridCursorModeOptions): void {
  const { keyDriven } = useSyncExternalStore(
    visitor.subscribe,
    visitor.getSnapshot,
  );

  useEffect(() => {
    store.dispatch(cursorModeAction(visitor, { mdRows }));
  }, [keyDriven, mdRows, visitor, store]);
}
