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

interface UseGridScrollRestoreOptions extends PointerStorageInput {
  layout: ScreenLayout | null;
  mdCursor: MdCursor | null;
  scrollToOffset: (offset: number) => void;
}

export function useGridScrollRestore({
  coarsePointer,
  route,
  storage,
  layout,
  mdCursor,
  scrollToOffset,
}: UseGridScrollRestoreOptions): void {
  const [top, setTop] = useState(() =>
    viewportTopForPointer({ coarsePointer, route, storage }),
  );

  useLayoutEffect(() => {
    if (top === null || layout === null || mdCursor === null) return;
    if (layout.screenRows.length === 0) return;

    setTop(null);
    scrollToOffset(restoredScrollTop({ layout, mdCursor, top }));
  }, [layout, mdCursor, scrollToOffset, top]);
}
