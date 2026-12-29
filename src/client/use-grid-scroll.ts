import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from "@tanstack/redact";
import { snapScrollOffset } from "#src/client/geometry.ts";
import type { GridContext } from "#src/client/grid-state.ts";
import type { GridStore } from "#src/client/grid-store.ts";

const SCROLL_IDLE_MS = 120;

interface ScrollBox {
  addEventListener: (
    type: "scroll" | "scrollend",
    listener: () => void,
  ) => void;
  removeEventListener: (
    type: "scroll" | "scrollend",
    listener: () => void,
  ) => void;
}

interface GlideTarget {
  addEventListener: (type: "wheel" | "touchmove", listener: () => void) => void;
  removeEventListener: (
    type: "wheel" | "touchmove",
    listener: () => void,
  ) => void;
}

interface ScrollTimers {
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (id: number) => void;
}

interface ScrollSettleOptions<Scroll> {
  helpOpen: boolean;
  contextAt: (scroll: Scroll) => GridContext | null;
  publishTopRow: (context: GridContext) => void;
  settle: (context: GridContext) => void;
}

interface GridScrollListenersOptions<
  Scroll extends ScrollBox,
> extends ScrollSettleOptions<Scroll> {
  glideTarget: GlideTarget;
  timers: ScrollTimers;
  endGlide: () => void;
}

export function gridScrollListeners<Scroll extends ScrollBox>(
  scroll: Scroll,
  options: GridScrollListenersOptions<Scroll>,
): () => void {
  const {
    glideTarget,
    timers,
    helpOpen,
    contextAt,
    publishTopRow,
    settle,
    endGlide,
  } = options;
  if (helpOpen) return () => undefined;

  let idleTimer: number | null = null;
  const clearIdleTimer = () => {
    if (idleTimer === null) return;
    timers.clearTimeout(idleTimer);
    idleTimer = null;
  };
  const settleNow = () => {
    clearIdleTimer();
    gridScrollPublishAndSettle(scroll, {
      helpOpen,
      contextAt,
      publishTopRow,
      settle,
    });
  };
  const onScroll = () => {
    clearIdleTimer();
    const context = contextAt(scroll);
    if (context !== null) publishTopRow(context);
    idleTimer = timers.setTimeout(settleNow, SCROLL_IDLE_MS);
  };

  scroll.addEventListener("scrollend", settleNow);
  scroll.addEventListener("scroll", onScroll);
  glideTarget.addEventListener("wheel", endGlide);
  glideTarget.addEventListener("touchmove", endGlide);

  return () => {
    scroll.removeEventListener("scrollend", settleNow);
    scroll.removeEventListener("scroll", onScroll);
    glideTarget.removeEventListener("wheel", endGlide);
    glideTarget.removeEventListener("touchmove", endGlide);
    clearIdleTimer();
  };
}

export function gridScrollPublishAndSettle<Scroll>(
  scroll: Scroll,
  options: ScrollSettleOptions<Scroll>,
): void {
  const { helpOpen, contextAt, publishTopRow, settle } = options;
  const context = contextAt(scroll);
  if (context === null) return;

  publishTopRow(context);
  if (helpOpen) return;

  settle(context);
}

interface UseGridScrollOptions {
  scrollRef: { current: HTMLDivElement | null };
  helpOpen: boolean;
  contextAt: (scroll: HTMLDivElement) => GridContext | null;
  store: GridStore;
  endGlide: () => void;
  glideTarget: GlideTarget;
  timers: ScrollTimers;
}

export function useGridScroll({
  scrollRef,
  helpOpen,
  contextAt,
  store,
  endGlide,
  glideTarget,
  timers,
}: UseGridScrollOptions): number {
  const [topRow, setTopRow] = useState(0);
  const publishTopRow = useCallback((context: GridContext) => {
    setTopRow(
      snapScrollOffset(context.scrollTop, {
        cellH: context.geometry.cellH,
      }).topScreenRow,
    );
  }, []);
  const settle = (context: GridContext) => {
    store.dispatch({ type: "scroll-settled", context });
  };

  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    return gridScrollListeners(scroll, {
      glideTarget,
      timers,
      helpOpen,
      contextAt,
      publishTopRow,
      settle,
      endGlide,
    });
  }, [contextAt, endGlide, helpOpen, publishTopRow, store]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    gridScrollPublishAndSettle(scroll, {
      helpOpen,
      contextAt,
      publishTopRow,
      settle,
    });
  }, [helpOpen, contextAt, publishTopRow, store]);

  return topRow;
}
