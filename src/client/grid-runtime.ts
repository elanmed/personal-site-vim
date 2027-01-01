import type { ScreenLayoutStore } from "#src/client/geometry.ts";
import { gridContext } from "#src/client/grid-context.ts";
import {
  initialState,
  selectPressHandled,
  type GridAction,
  type GridContext,
  type GridState,
} from "#src/client/grid-state.ts";
import { createGridStore } from "#src/client/grid-store.ts";
import type { KeyPress } from "#src/client/keys.ts";
import type { Visitor } from "#src/client/visitor.ts";
import type { MdRow } from "#src/shared/types.ts";

const SCROLL_IDLE_MS = 120;

export interface GridKeyDownEvent extends KeyPress {
  repeat: boolean;
  preventDefault: () => void;
}

export interface GridKeyDownTarget {
  addEventListener: (
    type: "keydown",
    listener: (event: GridKeyDownEvent) => void,
  ) => void;
  removeEventListener: (
    type: "keydown",
    listener: (event: GridKeyDownEvent) => void,
  ) => void;
}

export interface GridScrollTarget {
  readonly scrollTop: number;
  addEventListener: (
    type: "scroll" | "scrollend",
    listener: () => void,
  ) => void;
  removeEventListener: (
    type: "scroll" | "scrollend",
    listener: () => void,
  ) => void;
}

export interface GridGlideTarget {
  addEventListener: (type: "wheel" | "touchmove", listener: () => void) => void;
  removeEventListener: (
    type: "wheel" | "touchmove",
    listener: () => void,
  ) => void;
}

export interface GridTimers {
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (id: number) => void;
}

export interface GridHandle<Target> {
  current: Target | null;
}

export interface GridRuntimeOptions {
  mdRows: MdRow[];
  visitor: Visitor;
  layoutStore: ScreenLayoutStore;
  container: GridHandle<GridKeyDownTarget>;
  scroll: GridHandle<GridScrollTarget>;
  glideTarget: GridGlideTarget;
  timers: GridTimers;
  onAction: (action: GridAction, previous: GridState, next: GridState) => void;
  endGlide: () => void;
}

export interface GridRuntime {
  attach: () => void;
  detach: () => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => GridState;
  dispatch: (action: GridAction) => void;
}

export function createGridRuntime(options: GridRuntimeOptions): GridRuntime {
  const {
    mdRows,
    visitor,
    layoutStore,
    container,
    scroll,
    glideTarget,
    timers,
    onAction,
    endGlide,
  } = options;

  const store = createGridStore({
    initialState: initialState({ mdCursor: visitor.loadCursor({ mdRows }) }),
    listener: onAction,
  });

  let idleTimer: number | null = null;
  let removeListeners: (() => void) | null = null;

  const context = (): GridContext | null => {
    const gridScroll = scroll.current;
    if (gridScroll === null) return null;

    const { layout } = layoutStore.getSnapshot();

    return gridContext({
      geometry: layout.geometry,
      mdRows,
      screenRows: layout.screenRows,
      scrollTop: gridScroll.scrollTop,
    });
  };

  const settle = () => {
    const settled = context();
    if (settled === null) return;

    store.dispatch({ type: "scroll-settled", context: settled });
  };

  const clearIdleTimer = () => {
    if (idleTimer === null) return;

    timers.clearTimeout(idleTimer);
    idleTimer = null;
  };

  const settleNow = () => {
    clearIdleTimer();
    settle();
  };

  const armIdleTimer = () => {
    clearIdleTimer();
    idleTimer = timers.setTimeout(settleNow, SCROLL_IDLE_MS);
  };

  const onKeyDown = (event: GridKeyDownEvent) => {
    if (!visitor.isKeyDriven()) return;

    const state = store.getState();
    if (state.mdCursor === null) return;

    const pressContext = context();
    if (pressContext === null) return;

    if (selectPressHandled(state, event)) event.preventDefault();

    store.dispatch({
      type: "press",
      press: event,
      repeat: event.repeat,
      context: pressContext,
    });
  };

  const attach = () => {
    if (removeListeners !== null) return;

    const gridContainer = container.current;
    const gridScroll = scroll.current;
    if (gridContainer === null || gridScroll === null) return;

    settle();

    gridScroll.addEventListener("scrollend", settleNow);
    gridScroll.addEventListener("scroll", armIdleTimer);
    glideTarget.addEventListener("wheel", endGlide);
    glideTarget.addEventListener("touchmove", endGlide);
    gridContainer.addEventListener("keydown", onKeyDown);

    removeListeners = () => {
      gridContainer.removeEventListener("keydown", onKeyDown);
      gridScroll.removeEventListener("scrollend", settleNow);
      gridScroll.removeEventListener("scroll", armIdleTimer);
      glideTarget.removeEventListener("wheel", endGlide);
      glideTarget.removeEventListener("touchmove", endGlide);
      clearIdleTimer();
    };
  };

  const detach = () => {
    if (removeListeners === null) return;

    removeListeners();
    removeListeners = null;
  };

  return {
    attach,
    detach,
    subscribe: store.subscribe,
    getSnapshot: store.getState,
    dispatch: store.dispatch,
  };
}
