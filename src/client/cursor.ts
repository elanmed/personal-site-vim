import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { MdRow, Viewport } from "#src/client/geometry.ts";
import type { MdLine } from "#src/shared/types.ts";

export interface MdCursor {
  line: number;
  col: number;
  desiredColumn: number;
}

export interface ScreenCursor {
  row: number;
  cell: number;
}

export const MD_ORIGIN: MdCursor = { line: 0, col: 0, desiredColumn: 0 };

export type Motion =
  | "down"
  | "up"
  | "left"
  | "right"
  | "line-start"
  | "line-first-non-blank"
  | "line-end"
  | "word-forward"
  | "word-back"
  | "word-end"
  | "document-start"
  | "document-end"
  | "half-page-down"
  | "half-page-up";

export interface MoveOptions {
  mdLines: MdLine[];
  mdRows: MdRow[];
  cursor: MdCursor;
  motion: Motion;
  viewport: Viewport;
}

export interface SettleOptions {
  cursor: MdCursor;
  previous: Viewport;
  next: Viewport;
}

export function toScreenCursor(
  mdRows: MdRow[],
  options: { cursor: MdCursor; viewport: Viewport },
): ScreenCursor {
  const { cursor, viewport } = options;
  const mdRowIndex = mdRows.findLastIndex(
    (mdRow) =>
      mdRow.lineIndex === cursor.line && mdRow.startMdCol <= cursor.col,
  );
  const mdRow = mdRows[mdRowIndex];
  assertAtRuntime(mdRow !== undefined);

  return {
    row: mdRowIndex - viewport.topRow,
    cell: cursor.col - mdRow.startMdCol,
  };
}

export function toMdCursor(
  mdRows: MdRow[],
  options: { screen: ScreenCursor; viewport: Viewport },
): MdCursor {
  throw new Error("not implemented");
}

export function moveMdCursor(options: MoveOptions): MdCursor {
  throw new Error("not implemented");
}

export function settleMdCursor(
  mdRows: MdRow[],
  options: SettleOptions,
): MdCursor {
  throw new Error("not implemented");
}
