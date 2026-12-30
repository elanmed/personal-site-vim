import { useLayoutEffect, useState } from "@tanstack/redact";
import {
  restoredScrollTop,
  type MdCursor,
  type MdPosition,
} from "#src/client/cursor.ts";
import { loadViewportTop } from "#src/client/cursor-storage.ts";
import type { ScreenLayout } from "#src/client/geometry.ts";

interface RestoreStorage {
  getItem(key: string): string | null;
}

interface PointerStorageInput {
  coarsePointer: boolean;
  route: string;
  storage: RestoreStorage;
}

export function viewportTopForPointer({
  coarsePointer,
  route,
  storage,
}: PointerStorageInput): MdPosition | null {
  return coarsePointer ? null : loadViewportTop({ storage, route });
}

interface RestoreScrollBox {
  scrollTop: number;
}

interface RestoreScrollOptions {
  layout: ScreenLayout | null;
  mdCursor: MdCursor | null;
  top: MdPosition | null;
}

export function restoreScroll(
  scroll: RestoreScrollBox,
  options: RestoreScrollOptions,
): boolean {
  const { layout, mdCursor, top } = options;
  if (top === null || layout === null || mdCursor === null) return false;
  if (layout.screenRows.length === 0) return false;

  scroll.scrollTop = restoredScrollTop({ layout, mdCursor, top });
  return true;
}

interface UseGridScrollRestoreOptions extends PointerStorageInput {
  layout: ScreenLayout | null;
  mdCursor: MdCursor | null;
  scrollRef: { current: HTMLDivElement | null };
}

export function useGridScrollRestore({
  coarsePointer,
  route,
  storage,
  layout,
  mdCursor,
  scrollRef,
}: UseGridScrollRestoreOptions): void {
  const [top, setTop] = useState(() =>
    viewportTopForPointer({ coarsePointer, route, storage }),
  );

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;

    if (restoreScroll(scroll, { layout, mdCursor, top })) setTop(null);
  }, [layout, mdCursor, scrollRef, top]);
}
