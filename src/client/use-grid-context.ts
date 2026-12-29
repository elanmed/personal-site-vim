import { useCallback } from "@tanstack/redact";
import type { ScreenGeometry, ScreenRow } from "#src/client/geometry.ts";
import type { GridContext } from "#src/client/grid-state.ts";
import type { MdRow } from "#src/shared/types.ts";

interface GridContextInput {
  geometry: ScreenGeometry | null;
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  scrollTop: number;
}

export function gridContext(input: GridContextInput): GridContext | null {
  const { geometry, mdRows, screenRows, scrollTop } = input;
  if (geometry === null) return null;

  return { mdRows, screenRows, geometry, scrollTop };
}

type UseGridContextOptions = Omit<GridContextInput, "scrollTop">;

export function useGridContext({
  geometry,
  mdRows,
  screenRows,
}: UseGridContextOptions): (scroll: HTMLDivElement) => GridContext | null {
  return useCallback(
    (scroll: HTMLDivElement): GridContext | null =>
      gridContext({
        geometry,
        mdRows,
        screenRows,
        scrollTop: scroll.scrollTop,
      }),
    [geometry, mdRows, screenRows],
  );
}
