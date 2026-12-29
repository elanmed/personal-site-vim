import { useLayoutEffect } from "@tanstack/redact";
import type { LayoutEffects, ScreenLayoutStore } from "#src/client/geometry.ts";
import type { GridAction, GridContext } from "#src/client/grid-state.ts";
import type { GridStore } from "#src/client/grid-store.ts";

type ReflowAction = Extract<GridAction, { type: "reflow" }>;

export function reflowAction(context: GridContext | null): ReflowAction | null {
  return context === null ? null : { type: "reflow", context };
}

interface ReflowFields<Scroll> {
  helpOpen: boolean;
  scrollRef: { current: Scroll | null };
  contextAt: (scroll: Scroll) => GridContext | null;
  layoutStore: { flush: (effects: LayoutEffects) => void };
}

interface ReflowOptions<Scroll> extends ReflowFields<Scroll> {
  measure: () => void;
  dispatch: (action: GridAction) => void;
}

export function gridReflow<Scroll>(options: ReflowOptions<Scroll>): void {
  const { helpOpen, scrollRef, contextAt, layoutStore, measure, dispatch } =
    options;
  if (helpOpen) return;

  layoutStore.flush({
    measure,
    revealCursor: () => {
      const scroll = scrollRef.current;
      if (scroll === null) return;

      const action = reflowAction(contextAt(scroll));
      if (action !== null) dispatch(action);
    },
  });
}

interface UseGridReflowOptions extends ReflowFields<HTMLDivElement> {
  layoutStore: ScreenLayoutStore;
  virtualizer: { measure: () => void };
  store: GridStore;
}

export function useGridReflow({
  layoutStore,
  helpOpen,
  scrollRef,
  contextAt,
  virtualizer,
  store,
}: UseGridReflowOptions): void {
  useLayoutEffect(() => {
    gridReflow({
      helpOpen,
      scrollRef,
      contextAt,
      layoutStore,
      measure: () => {
        virtualizer.measure();
      },
      dispatch: (action) => {
        store.dispatch(action);
      },
    });
  }, [layoutStore, contextAt, virtualizer, helpOpen, store]);
}
