import { useEffect, useLayoutEffect, useState } from "@tanstack/redact";
import {
  rowWindowForLayout,
  type RowWindow,
  type ScreenLayout,
} from "#src/client/geometry.ts";
import type { GridContext } from "#src/client/grid-state.ts";
import type { GridStore } from "#src/client/grid-store.ts";

const SCROLL_IDLE_MS = 120;

interface ScrollBox {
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
  contextAt: (scroll: Scroll) => GridContext | null;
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
  const { glideTarget, timers, contextAt, settle, endGlide } = options;

  let idleTimer: number | null = null;
  const clearIdleTimer = () => {
    if (idleTimer === null) return;
    timers.clearTimeout(idleTimer);
    idleTimer = null;
  };
  const settleNow = () => {
    clearIdleTimer();
    gridScrollSettle(scroll, { contextAt, settle });
  };
  const onScroll = () => {
    clearIdleTimer();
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

interface AnimationFrames {
  requestAnimationFrame: (callback: () => void) => number;
  cancelAnimationFrame: (id: number) => void;
}

interface ScrollTopSubscriptionOptions {
  frames: AnimationFrames;
  onChange: (scrollTop: number) => void;
}

export function subscribeScrollTop(
  scroll: ScrollBox,
  options: ScrollTopSubscriptionOptions,
): () => void {
  const { frames, onChange } = options;
  let pending: number | null = null;

  const publish = () => {
    pending = null;
    onChange(scroll.scrollTop);
  };
  const onScroll = () => {
    if (pending !== null) return;
    pending = frames.requestAnimationFrame(publish);
  };

  scroll.addEventListener("scroll", onScroll);

  return () => {
    scroll.removeEventListener("scroll", onScroll);
    if (pending !== null) frames.cancelAnimationFrame(pending);
  };
}

interface UseGridRowWindowOptions {
  scrollRef: { current: HTMLDivElement | null };
  layout: ScreenLayout | null;
  overscan: number;
}

export interface RowWindowState {
  scrollTop: number;
  rowWindow: RowWindow;
}

export function useGridRowWindow({
  scrollRef,
  layout,
  overscan,
}: UseGridRowWindowOptions): RowWindowState {
  const [scrollTop, setScrollTop] = useState(0);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    return subscribeScrollTop(scroll, {
      frames: window,
      onChange: setScrollTop,
    });
  }, [scrollRef]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    setScrollTop(scroll.scrollTop);
  }, [layout, scrollRef]);

  return {
    scrollTop,
    rowWindow: rowWindowForLayout({ layout, scrollTop, overscan }),
  };
}

export function gridScrollSettle<Scroll>(
  scroll: Scroll,
  options: ScrollSettleOptions<Scroll>,
): void {
  const { contextAt, settle } = options;
  const context = contextAt(scroll);
  if (context === null) return;

  settle(context);
}

interface UseGridScrollOptions {
  scrollRef: { current: HTMLDivElement | null };
  contextAt: (scroll: HTMLDivElement) => GridContext | null;
  store: GridStore;
  endGlide: () => void;
  glideTarget: GlideTarget;
  timers: ScrollTimers;
}

function scrollSettler(store: GridStore): (context: GridContext) => void {
  return (context) => {
    store.dispatch({ type: "scroll-settled", context });
  };
}

export function useGridScroll({
  scrollRef,
  contextAt,
  store,
  endGlide,
  glideTarget,
  timers,
}: UseGridScrollOptions): void {
  useEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    return gridScrollListeners(scroll, {
      glideTarget,
      timers,
      contextAt,
      settle: scrollSettler(store),
      endGlide,
    });
  }, [contextAt, endGlide, glideTarget, scrollRef, store, timers]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    gridScrollSettle(scroll, {
      contextAt,
      settle: scrollSettler(store),
    });
  }, [contextAt, scrollRef, store]);
}
