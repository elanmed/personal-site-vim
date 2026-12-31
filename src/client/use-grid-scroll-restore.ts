import { useLayoutEffect, useState } from "@tanstack/redact";
import {
  restoredScrollTop,
  type MdCursor,
  type MdPosition,
} from "#src/client/cursor.ts";
import type { ScreenLayout } from "#src/client/geometry.ts";
import type { Visitor } from "#src/client/visitor.ts";

interface RestoreScrollBox {
  scrollTop: number;
}

interface RestoreScrollOptions {
  layout: ScreenLayout;
  mdCursor: MdCursor | null;
  top: MdPosition | null;
}

export function restoreScroll(
  scroll: RestoreScrollBox,
  options: RestoreScrollOptions,
): boolean {
  const { layout, mdCursor, top } = options;
  if (top === null || mdCursor === null) return false;
  if (layout.screenRows.length === 0) return false;

  scroll.scrollTop = restoredScrollTop({ layout, mdCursor, top });
  return true;
}

interface UseGridScrollRestoreOptions {
  layout: ScreenLayout;
  route: string;
  visitor: Visitor;
  mdCursor: MdCursor | null;
  scrollRef: { current: HTMLDivElement | null };
}

export function useGridScrollRestore({
  layout,
  route,
  visitor,
  mdCursor,
  scrollRef,
}: UseGridScrollRestoreOptions): void {
  const [top, setTop] = useState(() => visitor.loadTop({ route }));

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    if (restoreScroll(scroll, { layout, mdCursor, top })) setTop(null);
  }, [layout, mdCursor, scrollRef, top]);
}
