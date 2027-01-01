import { useEffect, useSyncExternalStore } from "@tanstack/redact";
import type { GridAction } from "#src/client/grid-state.ts";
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
  dispatch: (action: GridAction) => void;
}

export function useGridCursorMode({
  mdRows,
  visitor,
  dispatch,
}: UseGridCursorModeOptions): void {
  const { keyDriven } = useSyncExternalStore(
    visitor.subscribe,
    visitor.getSnapshot,
  );

  useEffect(() => {
    dispatch(cursorModeAction(visitor, { mdRows }));
  }, [keyDriven, mdRows, visitor, dispatch]);
}
