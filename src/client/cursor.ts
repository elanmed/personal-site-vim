import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { ScreenRow, Viewport } from "#src/client/geometry.ts";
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
  screenRows: ScreenRow[];
  mdCursor: MdCursor;
  motion: Motion;
  viewport: Viewport;
}

export interface SettleOptions {
  mdCursor: MdCursor;
  previousViewport: Viewport;
  nextViewport: Viewport;
}

export function toScreenCursor(
  screenRows: ScreenRow[],
  options: { mdCursor: MdCursor },
): ScreenCursor {
  const { mdCursor } = options;
  const screenRowIndex = screenRows.findLastIndex(
    (screenRow) =>
      screenRow.lineIndex === mdCursor.line &&
      screenRow.fromMdCol <= mdCursor.col,
  );
  const screenRow = screenRows[screenRowIndex];
  assertAtRuntime(screenRow !== undefined);

  return {
    row: screenRowIndex,
    cell: mdCursor.col - screenRow.fromMdCol,
  };
}

export function toMdCursor(
  screenRows: ScreenRow[],
  options: { screenCursor: ScreenCursor },
): MdCursor {
  throw new Error("not implemented");
}

export function moveMdCursor(options: MoveOptions): MdCursor {
  throw new Error("not implemented");
}

export function settleMdCursor(
  screenRows: ScreenRow[],
  options: SettleOptions,
): MdCursor {
  throw new Error("not implemented");
}
