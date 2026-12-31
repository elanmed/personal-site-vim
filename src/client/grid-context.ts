import type { ScreenGeometry, ScreenRow } from "#src/client/geometry.ts";
import type { GridContext } from "#src/client/grid-state.ts";
import type { MdRow } from "#src/shared/types.ts";

interface GridContextInput {
  geometry: ScreenGeometry;
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  scrollTop: number;
}

export function gridContext(input: GridContextInput): GridContext | null {
  const { geometry, mdRows, screenRows, scrollTop } = input;
  if (screenRows.length === 0) return null;

  return { mdRows, screenRows, geometry, scrollTop };
}
