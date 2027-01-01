import { useEffect, useLayoutEffect, useState } from "@tanstack/redact";
import {
  rowWindowForLayout,
  type RowWindow,
  type ScreenLayout,
} from "#src/client/geometry.ts";
import type { GridScrollTarget } from "#src/client/grid-runtime.ts";

export interface AnimationFrames {
  requestAnimationFrame: (callback: () => void) => number;
  cancelAnimationFrame: (id: number) => void;
}

interface ScrollTopSubscriptionOptions {
  frames: AnimationFrames;
  onChange: (scrollTop: number) => void;
}

export function subscribeScrollTop(
  scroll: GridScrollTarget,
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
  layout: ScreenLayout;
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
