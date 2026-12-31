import { useEffect, useSyncExternalStore } from "@tanstack/redact";
import type { ScreenRow } from "#src/client/geometry.ts";
import {
  selectPressHandled,
  type GridAction,
  type GridContext,
  type GridState,
} from "#src/client/grid-state.ts";
import type { GridStore } from "#src/client/grid-store.ts";
import type { MdCursor } from "#src/client/cursor.ts";
import type { KeyPress } from "#src/client/keys.ts";
import type { Visitor } from "#src/client/visitor.ts";

interface GridKeyPressInput {
  state: GridState;
  press: KeyPress;
  repeat: boolean;
  context: GridContext | null;
}

interface GridKeyPressDecision {
  preventDefault: boolean;
  action: GridAction | null;
}

export function gridKeyPress({
  state,
  press,
  repeat,
  context,
}: GridKeyPressInput): GridKeyPressDecision {
  if (context === null) return { preventDefault: false, action: null };

  return {
    preventDefault: selectPressHandled(state, press),
    action: { type: "press", press, repeat, context },
  };
}

interface UseGridKeyboardOptions {
  mdCursor: MdCursor | null;
  visitor: Visitor;
  screenRows: ScreenRow[];
  containerRef: { current: HTMLDivElement | null };
  scrollRef: { current: HTMLDivElement | null };
  contextAt: (scroll: HTMLDivElement) => GridContext | null;
  store: GridStore;
}

export function useGridKeyboard({
  mdCursor,
  visitor,
  screenRows,
  containerRef,
  scrollRef,
  contextAt,
  store,
}: UseGridKeyboardOptions): void {
  const { keyDriven } = useSyncExternalStore(
    visitor.subscribe,
    visitor.getSnapshot,
  );

  useEffect(() => {
    const container = containerRef.current;
    const scroll = scrollRef.current;
    if (!keyDriven || mdCursor === null || screenRows.length === 0) return;
    if (container === null || scroll === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const decision = gridKeyPress({
        state: store.getState(),
        press: event,
        repeat: event.repeat,
        context: contextAt(scroll),
      });

      if (decision.preventDefault) event.preventDefault();
      if (decision.action !== null) store.dispatch(decision.action);
    };

    container.addEventListener("keydown", onKeyDown);
    return () => {
      container.removeEventListener("keydown", onKeyDown);
    };
  }, [
    keyDriven,
    containerRef,
    contextAt,
    mdCursor,
    screenRows,
    scrollRef,
    store,
  ]);
}
