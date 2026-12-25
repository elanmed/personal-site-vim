import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { ScreenRow, Viewport } from "#src/client/geometry.ts";
import type { MdRow } from "#src/shared/types.ts";

export interface MdCursor {
  mdRow: number;
  mdCol: number;
  desiredColumn: number;
}

export interface ScreenCursor {
  screenRow: number;
  screenCol: number;
}

export const MD_ORIGIN: MdCursor = { mdRow: 0, mdCol: 0, desiredColumn: 0 };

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
  mdRows: MdRow[];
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
      screenRow.fromMdRow === mdCursor.mdRow &&
      screenRow.fromMdCol <= mdCursor.mdCol,
  );
  const screenRow = screenRows[screenRowIndex];
  assertAtRuntime(screenRow !== undefined);

  return {
    screenRow: screenRowIndex,
    screenCol: mdCursor.mdCol - screenRow.fromMdCol,
  };
}

export function toMdCursor(
  screenRows: ScreenRow[],
  options: { screenCursor: ScreenCursor },
): MdCursor {
  const { screenCursor } = options;
  const screenRow = screenRows[screenCursor.screenRow];
  assertAtRuntime(screenRow !== undefined);
  const usedCols_0i = Math.max(screenRow.usedCols - 1, 0);
  const screenCol = Math.min(screenCursor.screenCol, usedCols_0i);

  return {
    mdRow: screenRow.fromMdRow,
    mdCol: screenRow.fromMdCol + screenCol,
    desiredColumn: screenCol,
  };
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
