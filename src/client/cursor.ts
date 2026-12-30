import { assertAtRuntime } from "#src/shared/asserts.ts";
import {
  gutterWidth,
  restoredTopScreenRow,
  type Point,
  type ScreenGeometry,
  type ScreenLayout,
  type ScreenRow,
  type ScrollAnchor,
  type Viewport,
} from "#src/client/geometry.ts";
import type { MdRow, ScreenCell } from "#src/shared/types.ts";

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

export const MOTIONS = [
  "down",
  "up",
  "left",
  "right",
  "line-start",
  "line-first-non-blank",
  "line-end",
  "word-forward",
  "word-back",
  "word-end",
  "word-end-back",
  "WORD-forward",
  "WORD-back",
  "WORD-end",
  "WORD-end-back",
  "paragraph-forward",
  "paragraph-back",
  "sentence-forward",
  "sentence-back",
  "row-forward",
  "row-back",
  "row-last-non-blank",
  "document-start",
  "document-end",
  "line-address",
  "half-page-down",
  "half-page-up",
  "page-down",
  "page-up",
  "viewport-top",
  "viewport-middle",
  "viewport-bottom",
  "scroll-top",
  "scroll-middle",
  "scroll-bottom",
  "scroll-top-land",
  "scroll-middle-land",
  "scroll-bottom-land",
] as const;

export type Motion = (typeof MOTIONS)[number];

const SENTENCE_MOTIONS = ["sentence-forward", "sentence-back"] as const;

type SentenceMotion = (typeof SENTENCE_MOTIONS)[number];

export const FIND_MOTIONS = [
  "find-forward",
  "find-till-forward",
  "find-backward",
  "find-till-backward",
] as const;

export type FindMotion = (typeof FIND_MOTIONS)[number];

interface FindStep {
  step: number;
  offset: number;
  till: boolean;
  reverse: FindMotion;
}

const FIND_STEPS: Record<FindMotion, FindStep> = {
  "find-forward": { step: 1, offset: 0, till: false, reverse: "find-backward" },
  "find-till-forward": {
    step: 1,
    offset: -1,
    till: true,
    reverse: "find-till-backward",
  },
  "find-backward": {
    step: -1,
    offset: 0,
    till: false,
    reverse: "find-forward",
  },
  "find-till-backward": {
    step: -1,
    offset: 1,
    till: true,
    reverse: "find-till-forward",
  },
};

export function reversedFindMotion(motion: FindMotion): FindMotion {
  return FIND_STEPS[motion].reverse;
}

export function scrollAnchorOf(motion: Motion): ScrollAnchor | null {
  switch (motion) {
    case "scroll-top":
    case "scroll-top-land":
      return "top";
    case "scroll-middle":
    case "scroll-middle-land":
      return "middle";
    case "scroll-bottom":
    case "scroll-bottom-land":
      return "bottom";
    default:
      return null;
  }
}

export type FindHighlightRank = 1 | 2 | 3 | 4;

export type FindHighlightRanks = readonly (FindHighlightRank | null)[];

export function findHighlightRanks(
  mdRow: MdRow,
  options: { fromMdCol: number; motion: FindMotion },
): FindHighlightRanks {
  const ranks: (FindHighlightRank | null)[] = mdRow.map(() => null);
  const { step } = FIND_STEPS[options.motion];
  const seen = new Map<string, number>();

  for (
    let mdCol = options.fromMdCol + step;
    mdCol >= 0 && mdCol < mdRow.length;
    mdCol += step
  ) {
    const cell = mdRow[mdCol];
    assertAtRuntime(cell !== undefined);
    const count = (seen.get(cell.ch) ?? 0) + 1;
    seen.set(cell.ch, count);
    ranks[mdCol] = rankFor(count);
  }

  return ranks;
}

function rankFor(count: number): FindHighlightRank {
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  return 4;
}

type SingleMotion = Exclude<Motion, "line-address" | SentenceMotion>;

export const COUNTED_MOTIONS: ReadonlySet<Motion> = new Set<Motion>([
  "down",
  "up",
  "left",
  "right",
  "word-forward",
  "word-back",
  "word-end",
  "word-end-back",
  "WORD-forward",
  "WORD-back",
  "WORD-end",
  "WORD-end-back",
  "paragraph-forward",
  "paragraph-back",
  "sentence-forward",
  "sentence-back",
  "row-forward",
  "row-back",
  "half-page-down",
  "half-page-up",
  "page-down",
  "page-up",
]);

export interface FindOptions {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  mdCursor: MdCursor;
  motion: FindMotion;
  char: string;
  count: number;
  repeat: boolean;
}

export interface MoveOptions {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  mdCursor: MdCursor;
  motion: Motion;
  viewport: Viewport;
  count: number;
}

export function toScreenCursor(
  screenRows: ScreenRow[],
  options: { mdCursor: MdCursor },
): ScreenCursor {
  const { mdCursor } = options;
  const screenRowIndex = screenRowIndexAt(screenRows, { position: mdCursor });
  const screenRow = screenRows[screenRowIndex];
  assertAtRuntime(screenRow !== undefined);

  return {
    screenRow: screenRowIndex,
    screenCol: mdCursor.mdCol - screenRow.fromMdCol,
  };
}

function screenRowOfPosition(
  screenRows: ScreenRow[],
  options: { position: MdPosition },
): number {
  const screenRowIndex = screenRowIndexAt(screenRows, options);

  return screenRowIndex === -1 ? screenRows.length - 1 : screenRowIndex;
}

export function restoredScrollTop(options: {
  layout: ScreenLayout;
  mdCursor: MdCursor;
  top: MdPosition;
}): number {
  const { screenRows, geometry } = options.layout;

  return (
    restoredTopScreenRow({
      topScreenRow: screenRowOfPosition(screenRows, { position: options.top }),
      cursorScreenRow: toScreenCursor(screenRows, {
        mdCursor: options.mdCursor,
      }).screenRow,
      rows: geometry.rows,
      screenRowCount: screenRows.length,
    }) * geometry.cellH
  );
}

function screenRowIndexAt(
  screenRows: ScreenRow[],
  options: { position: MdPosition },
): number {
  const { position } = options;

  return screenRows.findLastIndex(
    (screenRow) =>
      screenRow.fromMdRow === position.mdRow &&
      screenRow.fromMdCol <= position.mdCol,
  );
}

export function anchorMdCursor(
  screenRows: ScreenRow[],
  options: { mdCursor: MdCursor },
): MdCursor {
  if (screenRows.length === 0) return options.mdCursor;

  const screenCursor = toScreenCursor(screenRows, {
    mdCursor: options.mdCursor,
  });

  return {
    mdRow: options.mdCursor.mdRow,
    mdCol: options.mdCursor.mdCol,
    desiredColumn: screenCursor.screenCol,
  };
}

export function screenCellAt(
  screenRows: ScreenRow[],
  screenCursor: ScreenCursor,
): ScreenCell {
  const screenRow = screenRows[screenCursor.screenRow];
  assertAtRuntime(screenRow !== undefined);
  const cell = screenRow.cells[screenCursor.screenCol];
  assertAtRuntime(cell !== undefined);

  return cell;
}

export function toMdCursor(
  screenRows: ScreenRow[],
  options: { screenCursor: ScreenCursor },
): MdCursor {
  const { screenCursor } = options;
  const cell = clampToScreenRow(screenRows, screenCursor);

  return {
    mdRow: cell.mdRow,
    mdCol: cell.mdCol,
    desiredColumn: screenCursor.screenCol,
  };
}

export function screenCursorAtPoint(
  screenRows: ScreenRow[],
  options: {
    point: Point;
    scrollTop: number;
    geometry: ScreenGeometry;
  },
): ScreenCursor | null {
  const { point, scrollTop, geometry } = options;
  const gutterW = gutterWidth(geometry.cellW, geometry.gutterCols);
  if (
    point.x < gutterW ||
    point.y < 0 ||
    point.x >= gutterW + geometry.cols * geometry.cellW ||
    point.y >= geometry.rows * geometry.cellH
  ) {
    return null;
  }

  const screenRow = Math.floor((point.y + scrollTop) / geometry.cellH);
  if (screenRow < 0 || screenRow >= screenRows.length) return null;

  return {
    screenRow,
    screenCol: Math.floor((point.x - gutterW) / geometry.cellW),
  };
}

export function moveMdCursor(options: MoveOptions): MdCursor {
  const { mdRows, screenRows, mdCursor, motion, viewport, count } = options;
  assertAtRuntime(count >= 1);

  if (motion === "line-address") {
    return moveToLineAddress({ mdRows, screenRows, count });
  }
  if (isSentenceMotion(motion)) {
    return moveBySentence({ mdRows, screenRows, mdCursor, motion, count });
  }

  const steps = COUNTED_MOTIONS.has(motion) ? count : 1;

  return repeatMove({
    mdCursor,
    count: steps,
    step: (cursor) =>
      moveOnce({
        mdRows,
        screenRows,
        mdCursor: cursor,
        motion,
        viewport,
      }),
  });
}

function isSentenceMotion(motion: Motion): motion is SentenceMotion {
  return SENTENCE_MOTIONS.some((sentenceMotion) => sentenceMotion === motion);
}

function repeatMove(options: {
  mdCursor: MdCursor;
  count: number;
  step: (mdCursor: MdCursor) => MdCursor;
}): MdCursor {
  const { mdCursor, count, step } = options;
  let cursor = mdCursor;

  for (let index = 0; index < count; index++) {
    const next = step(cursor);
    if (sameMdCursor(cursor, next)) break;
    cursor = next;
  }

  return cursor;
}

export function findMdCursor(options: FindOptions): MdCursor | null {
  const { mdRows, screenRows, mdCursor, motion, char, count, repeat } = options;
  assertAtRuntime(count >= 1);
  const mdCol = findCol(mdRowAt(mdRows, mdCursor.mdRow), {
    from: mdCursor.mdCol,
    char,
    motion,
    count,
    repeat,
  });
  if (mdCol === null) return null;

  return placeCursor(screenRows, { mdRow: mdCursor.mdRow, mdCol });
}

function moveOnce(
  options: Omit<MoveOptions, "count" | "motion"> & { motion: SingleMotion },
): MdCursor {
  const { mdRows, screenRows, mdCursor, motion, viewport } = options;

  switch (motion) {
    case "down":
      return moveVertically(screenRows, { mdCursor, rowDelta: 1 });
    case "up":
      return moveVertically(screenRows, { mdCursor, rowDelta: -1 });
    case "half-page-down":
      return moveVertically(screenRows, {
        mdCursor,
        rowDelta: halfPageRows(viewport),
      });
    case "half-page-up":
      return moveVertically(screenRows, {
        mdCursor,
        rowDelta: -halfPageRows(viewport),
      });
    case "page-down":
      return moveVertically(screenRows, {
        mdCursor,
        rowDelta: pageRows(viewport),
      });
    case "page-up":
      return moveVertically(screenRows, {
        mdCursor,
        rowDelta: -pageRows(viewport),
      });
    case "viewport-top":
      return placeAtScreenRow(screenRows, { screenRow: viewport.topScreenRow });
    case "viewport-middle":
      return placeAtScreenRow(screenRows, {
        screenRow: viewport.topScreenRow + Math.floor(viewport.rows / 2),
      });
    case "viewport-bottom":
      return placeAtScreenRow(screenRows, {
        screenRow: lastVisibleScreenRow(viewport),
      });
    case "scroll-top":
    case "scroll-middle":
    case "scroll-bottom":
      return mdCursor;
    case "scroll-top-land":
    case "scroll-middle-land":
    case "scroll-bottom-land": {
      const screenCursor = toScreenCursor(screenRows, { mdCursor });

      return placeAtScreenRow(screenRows, {
        screenRow: screenCursor.screenRow,
      });
    }
    case "left":
      return placeCursor(screenRows, {
        mdRow: mdCursor.mdRow,
        mdCol: Math.max(mdCursor.mdCol - 1, 0),
      });
    case "right":
      return placeCursor(screenRows, {
        mdRow: mdCursor.mdRow,
        mdCol: Math.min(
          mdCursor.mdCol + 1,
          lastCol(mdRowAt(mdRows, mdCursor.mdRow)),
        ),
      });
    case "line-start": {
      const screenCursor = toScreenCursor(screenRows, { mdCursor });
      const screenRow = screenRows[screenCursor.screenRow];
      assertAtRuntime(screenRow !== undefined);

      return placeCursor(screenRows, {
        mdRow: screenRow.fromMdRow,
        mdCol: screenRow.fromMdCol,
      });
    }
    case "line-first-non-blank":
      return placeCursor(screenRows, {
        mdRow: mdCursor.mdRow,
        mdCol: firstNonBlank(mdRowAt(mdRows, mdCursor.mdRow)),
      });
    case "line-end": {
      const screenCursor = toScreenCursor(screenRows, { mdCursor });
      const screenRow = screenRows[screenCursor.screenRow];
      assertAtRuntime(screenRow !== undefined);
      const cell = clampToScreenRow(screenRows, {
        screenRow: screenCursor.screenRow,
        screenCol: Math.max(screenRow.usedCols - 1, 0),
      });

      return placeCursor(screenRows, { mdRow: cell.mdRow, mdCol: cell.mdCol });
    }
    case "word-forward":
      return placeCursor(
        screenRows,
        wordForward(mdRows, { from: mdCursor, cellClass: cellWordClass }),
      );
    case "word-back":
      return placeCursor(
        screenRows,
        wordBack(mdRows, { from: mdCursor, cellClass: cellWordClass }),
      );
    case "word-end":
      return placeCursor(
        screenRows,
        wordEnd(mdRows, { from: mdCursor, cellClass: cellWordClass }),
      );
    case "word-end-back":
      return placeCursor(
        screenRows,
        wordEndBack(mdRows, { from: mdCursor, cellClass: cellWordClass }),
      );
    case "WORD-forward":
      return placeCursor(
        screenRows,
        wordForward(mdRows, { from: mdCursor, cellClass: cellBlankClass }),
      );
    case "WORD-back":
      return placeCursor(
        screenRows,
        wordBack(mdRows, { from: mdCursor, cellClass: cellBlankClass }),
      );
    case "WORD-end":
      return placeCursor(
        screenRows,
        wordEnd(mdRows, { from: mdCursor, cellClass: cellBlankClass }),
      );
    case "WORD-end-back":
      return placeCursor(
        screenRows,
        wordEndBack(mdRows, { from: mdCursor, cellClass: cellBlankClass }),
      );
    case "paragraph-forward":
      return placeCursor(screenRows, paragraphForward(mdRows, mdCursor));
    case "paragraph-back":
      return placeCursor(screenRows, paragraphBack(mdRows, mdCursor));
    case "row-forward":
      return placeAtMdRow({
        mdRows,
        screenRows,
        mdRow: Math.min(mdCursor.mdRow + 1, mdRows.length - 1),
      });
    case "row-back":
      return placeAtMdRow({
        mdRows,
        screenRows,
        mdRow: Math.max(mdCursor.mdRow - 1, 0),
      });
    case "row-last-non-blank":
      return placeCursor(screenRows, {
        mdRow: mdCursor.mdRow,
        mdCol: lastNonBlank(mdRowAt(mdRows, mdCursor.mdRow)),
      });
    case "document-start":
      return placeAtMdRow({ mdRows, screenRows, mdRow: 0 });
    case "document-end":
      return placeAtMdRow({
        mdRows,
        screenRows,
        mdRow: mdRows.length - 1,
      });
  }
}

function moveToLineAddress(options: {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  count: number;
}): MdCursor {
  const { mdRows, screenRows, count } = options;

  return placeAtMdRow({
    mdRows,
    screenRows,
    mdRow: Math.min(count - 1, mdRows.length - 1),
  });
}

function placeAtMdRow(options: {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  mdRow: number;
}): MdCursor {
  const { mdRows, screenRows, mdRow } = options;

  return placeCursor(screenRows, {
    mdRow,
    mdCol: firstNonBlank(mdRowAt(mdRows, mdRow)),
  });
}

export function clampMdCursor(
  mdRows: MdRow[],
  options: { mdCursor: MdCursor },
): MdCursor {
  if (mdRows.length === 0) return MD_ORIGIN;

  const mdRow = Math.min(
    Math.max(options.mdCursor.mdRow, 0),
    mdRows.length - 1,
  );
  const row = mdRowAt(mdRows, mdRow);

  return {
    mdRow,
    mdCol: Math.min(Math.max(options.mdCursor.mdCol, 0), lastCol(row)),
    desiredColumn: options.mdCursor.desiredColumn,
  };
}

export function clampCursorToViewport(
  screenRows: ScreenRow[],
  options: { mdCursor: MdCursor; viewport: Viewport },
): MdCursor {
  const { mdCursor, viewport } = options;
  const screenCursor = toScreenCursor(screenRows, { mdCursor });
  const screenRow = clampScreenRow(
    screenRows,
    Math.min(
      Math.max(screenCursor.screenRow, viewport.topScreenRow),
      lastVisibleScreenRow(viewport),
    ),
  );
  if (screenRow === screenCursor.screenRow) return mdCursor;

  return landOnScreenRow(screenRows, {
    screenRow,
    desiredColumn: mdCursor.desiredColumn,
  });
}

export interface MdPosition {
  mdRow: number;
  mdCol: number;
}

function clampToScreenRow(
  screenRows: ScreenRow[],
  options: { screenRow: number; screenCol: number },
): MdPosition {
  const screenRow = screenRows[options.screenRow];
  assertAtRuntime(screenRow !== undefined);
  const usedCols_0i = Math.max(screenRow.usedCols - 1, 0);
  const screenCol = Math.min(options.screenCol, usedCols_0i);

  return {
    mdRow: screenRow.fromMdRow,
    mdCol: screenRow.fromMdCol + screenCol,
  };
}

function landOnScreenRow(
  screenRows: ScreenRow[],
  options: { screenRow: number; desiredColumn: number },
): MdCursor {
  const screenRow = clampScreenRow(screenRows, options.screenRow);
  const cell = clampToScreenRow(screenRows, {
    screenRow,
    screenCol: options.desiredColumn,
  });

  return {
    mdRow: cell.mdRow,
    mdCol: cell.mdCol,
    desiredColumn: options.desiredColumn,
  };
}

function placeAtScreenRow(
  screenRows: ScreenRow[],
  options: { screenRow: number },
): MdCursor {
  const screenRow = clampScreenRow(screenRows, options.screenRow);
  const row = screenRows[screenRow];
  assertAtRuntime(row !== undefined);

  return placeCursor(
    screenRows,
    clampToScreenRow(screenRows, {
      screenRow,
      screenCol: firstNonBlankScreenCol(row),
    }),
  );
}

function lastVisibleScreenRow(viewport: Viewport): number {
  return viewport.topScreenRow + Math.max(viewport.rows, 1) - 1;
}

function firstNonBlankScreenCol(screenRow: ScreenRow): number {
  const screenCol = screenRow.cells.findIndex((cell) => cell.ch !== " ");
  return screenCol === -1 ? 0 : screenCol;
}

function clampScreenRow(screenRows: ScreenRow[], screenRow: number): number {
  return Math.min(Math.max(screenRow, 0), screenRows.length - 1);
}

function moveVertically(
  screenRows: ScreenRow[],
  options: { mdCursor: MdCursor; rowDelta: number },
): MdCursor {
  const { mdCursor, rowDelta } = options;
  const screenCursor = toScreenCursor(screenRows, { mdCursor });

  return landOnScreenRow(screenRows, {
    screenRow: screenCursor.screenRow + rowDelta,
    desiredColumn: mdCursor.desiredColumn,
  });
}

function sameMdCursor(a: MdCursor, b: MdCursor): boolean {
  return (
    a.mdRow === b.mdRow &&
    a.mdCol === b.mdCol &&
    a.desiredColumn === b.desiredColumn
  );
}

function placeCursor(screenRows: ScreenRow[], position: MdPosition): MdCursor {
  const screenCursor = toScreenCursor(screenRows, {
    mdCursor: {
      mdRow: position.mdRow,
      mdCol: position.mdCol,
      desiredColumn: 0,
    },
  });

  return {
    mdRow: position.mdRow,
    mdCol: position.mdCol,
    desiredColumn: screenCursor.screenCol,
  };
}

function findCol(
  mdRow: MdRow,
  options: {
    from: number;
    char: string;
    motion: FindMotion;
    count: number;
    repeat: boolean;
  },
): number | null {
  const { from, char, motion, count, repeat } = options;
  const { step, offset, till } = FIND_STEPS[motion];
  let found: number | null = null;
  let matches = 0;

  for (
    let mdCol = from + step;
    mdCol >= 0 && mdCol < mdRow.length;
    mdCol += step
  ) {
    const cell = mdRow[mdCol];
    assertAtRuntime(cell !== undefined);
    if (cell.ch !== char) continue;
    if (repeat && till && mdCol === from + step) continue;

    matches++;
    found = mdCol + offset;
    if (matches === count) break;
  }

  return found;
}

function halfPageRows(viewport: Viewport): number {
  return Math.max(1, Math.floor(viewport.rows / 2));
}

function pageRows(viewport: Viewport): number {
  return Math.max(1, viewport.rows);
}

function mdRowAt(mdRows: MdRow[], mdRow: number): MdRow {
  const row = mdRows[mdRow];
  assertAtRuntime(row !== undefined);
  return row;
}

function lastCol(mdRow: MdRow): number {
  return Math.max(mdRow.length - 1, 0);
}

function nonBlankCol(mdRow: MdRow, mdCol: number): number {
  return mdCol === -1 ? lastCol(mdRow) : mdCol;
}

function firstNonBlank(mdRow: MdRow): number {
  return nonBlankCol(
    mdRow,
    mdRow.findIndex((cell) => cell.ch !== " "),
  );
}

function lastNonBlank(mdRow: MdRow): number {
  return nonBlankCol(
    mdRow,
    mdRow.findLastIndex((cell) => cell.ch !== " "),
  );
}

type WordClass = "keyword" | "punctuation" | "blank";

type BlankClass = "blank" | "non-blank";

type CellClass = WordClass | BlankClass;

type CellClassOf = (mdRow: MdRow, mdCol: number) => CellClass;

interface WordStepOptions {
  from: MdPosition;
  cellClass: CellClassOf;
}

interface CellRunOptions {
  mdCol: number;
  cellClass: CellClassOf;
}

const KEYWORD_CHAR = /[\p{L}\p{Nd}_]/u;

function cellWordClass(mdRow: MdRow, mdCol: number): WordClass {
  const cell = mdRow[mdCol];
  assertAtRuntime(cell !== undefined);
  if (cell.ch === " ") return "blank";
  return KEYWORD_CHAR.test(cell.ch) ? "keyword" : "punctuation";
}

function cellBlankClass(mdRow: MdRow, mdCol: number): BlankClass {
  return cellIsBlank(mdRow, mdCol) ? "blank" : "non-blank";
}

function cellIsBlank(mdRow: MdRow, mdCol: number): boolean {
  return cellWordClass(mdRow, mdCol) === "blank";
}

function cellIsNonBlank(mdRow: MdRow, mdCol: number): boolean {
  return mdCol < mdRow.length && !cellIsBlank(mdRow, mdCol);
}

function firstCell(mdRows: MdRow[]): MdPosition {
  for (let mdRow = 0; mdRow < mdRows.length; mdRow++) {
    if (mdRowAt(mdRows, mdRow).length > 0) return { mdRow, mdCol: 0 };
  }
  return { mdRow: 0, mdCol: 0 };
}

function lastCell(mdRows: MdRow[]): MdPosition {
  for (let mdRow = mdRows.length - 1; mdRow >= 0; mdRow--) {
    const row = mdRowAt(mdRows, mdRow);
    if (row.length > 0) return { mdRow, mdCol: lastCol(row) };
  }
  return { mdRow: 0, mdCol: 0 };
}

function comesBefore(a: MdPosition, b: MdPosition): boolean {
  return a.mdRow < b.mdRow || (a.mdRow === b.mdRow && a.mdCol < b.mdCol);
}

function clampToDocumentEnd(mdRows: MdRow[], from: MdPosition): MdPosition {
  const last = lastCell(mdRows);
  return comesBefore(from, last) ? last : from;
}

function clampToDocumentStart(mdRows: MdRow[], from: MdPosition): MdPosition {
  const first = firstCell(mdRows);
  return comesBefore(first, from) ? first : from;
}

function wordForward(mdRows: MdRow[], options: WordStepOptions): MdPosition {
  const { from, cellClass } = options;
  const fromRow = mdRowAt(mdRows, from.mdRow);
  let mdCol = from.mdCol;

  if (cellIsNonBlank(fromRow, mdCol)) {
    mdCol = runEnd(fromRow, { mdCol, cellClass }) + 1;
  }

  for (let mdRow = from.mdRow; mdRow < mdRows.length; mdRow++) {
    const row = mdRowAt(mdRows, mdRow);
    mdCol = skipBlanks(row, mdCol);
    if (mdCol < row.length) return { mdRow, mdCol };

    mdCol = 0;
    if (mdRow + 1 < mdRows.length && mdRowAt(mdRows, mdRow + 1).length === 0) {
      return { mdRow: mdRow + 1, mdCol: 0 };
    }
  }

  return clampToDocumentEnd(mdRows, from);
}

function wordBack(mdRows: MdRow[], options: WordStepOptions): MdPosition {
  const { from, cellClass } = options;

  return scanBack(mdRows, {
    from,
    startMdCol: from.mdCol - 1,
    land: (mdRow, mdCol) => runStart(mdRow, { mdCol, cellClass }),
  });
}

function wordEndBack(mdRows: MdRow[], options: WordStepOptions): MdPosition {
  const { from, cellClass } = options;
  const fromRow = mdRowAt(mdRows, from.mdRow);
  const startMdCol = cellIsNonBlank(fromRow, from.mdCol)
    ? runStart(fromRow, { mdCol: from.mdCol, cellClass }) - 1
    : from.mdCol - 1;

  return scanBack(mdRows, {
    from,
    startMdCol,
    land: (mdRow, mdCol) => runEnd(mdRow, { mdCol, cellClass }),
  });
}

function scanBack(
  mdRows: MdRow[],
  options: {
    from: MdPosition;
    startMdCol: number;
    land: (mdRow: MdRow, mdCol: number) => number;
  },
): MdPosition {
  const { from, startMdCol, land } = options;
  let mdCol = startMdCol;

  for (let mdRow = from.mdRow; mdRow >= 0; mdRow--) {
    const row = mdRowAt(mdRows, mdRow);
    while (mdCol >= 0 && cellIsBlank(row, mdCol)) mdCol--;
    if (mdCol >= 0) return { mdRow, mdCol: land(row, mdCol) };
    if (mdRow > 0) mdCol = mdRowAt(mdRows, mdRow - 1).length - 1;
  }

  return clampToDocumentStart(mdRows, from);
}

function wordEnd(mdRows: MdRow[], options: WordStepOptions): MdPosition {
  const { from, cellClass } = options;
  let mdRow = from.mdRow;
  let mdCol = from.mdCol + 1;

  while (mdRow < mdRows.length) {
    const row = mdRowAt(mdRows, mdRow);
    mdCol = skipBlanks(row, mdCol);
    if (mdCol < row.length) {
      return { mdRow, mdCol: runEnd(row, { mdCol, cellClass }) };
    }

    mdRow++;
    mdCol = 0;
  }

  return clampToDocumentEnd(mdRows, from);
}

function paragraphForward(mdRows: MdRow[], from: MdPosition): MdPosition {
  for (let mdRow = from.mdRow + 1; mdRow < mdRows.length; mdRow++) {
    if (rowIsBlank(mdRowAt(mdRows, mdRow))) return { mdRow, mdCol: 0 };
  }

  return { mdRow: mdRows.length - 1, mdCol: 0 };
}

function paragraphBack(mdRows: MdRow[], from: MdPosition): MdPosition {
  for (let mdRow = from.mdRow - 1; mdRow >= 0; mdRow--) {
    if (rowIsBlank(mdRowAt(mdRows, mdRow))) return { mdRow, mdCol: 0 };
  }

  return { mdRow: 0, mdCol: 0 };
}

function rowIsBlank(mdRow: MdRow): boolean {
  return mdRow.every((cell) => cell.ch === " ");
}

const SENTENCE_TERMINATORS = new Set([".", "!", "?"]);
const SENTENCE_CLOSERS = new Set([")", "]", '"', "'"]);

interface MoveBySentenceOptions {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  mdCursor: MdCursor;
  motion: SentenceMotion;
  count: number;
}

interface SentenceNavigationOptions {
  mdRows: MdRow[];
  starts: MdPosition[];
  from: MdPosition;
}

function moveBySentence(options: MoveBySentenceOptions): MdCursor {
  const { mdRows, screenRows, mdCursor, motion, count } = options;
  const starts = sentenceStarts(mdRows);

  return repeatMove({
    mdCursor,
    count,
    step: (cursor) => {
      const position =
        motion === "sentence-forward"
          ? sentenceForward({ mdRows, starts, from: cursor })
          : sentenceBack({ mdRows, starts, from: cursor });

      return placeCursor(screenRows, position);
    },
  });
}

function sentenceForward(options: SentenceNavigationOptions): MdPosition {
  const { mdRows, starts, from } = options;
  const current = lastSentenceIndex(starts, from);
  const next = current === -1 ? starts[0] : starts[current + 1];

  return next ?? clampToDocumentEnd(mdRows, from);
}

function sentenceBack(options: SentenceNavigationOptions): MdPosition {
  const { mdRows, starts, from } = options;
  const current = lastSentenceIndex(starts, from);
  if (current === -1) return clampToDocumentStart(mdRows, from);

  const start = starts[current];
  assertAtRuntime(start !== undefined);
  if (start.mdRow !== from.mdRow || start.mdCol !== from.mdCol) return start;

  const previous = starts[current - 1];
  return previous ?? clampToDocumentStart(mdRows, from);
}

function lastSentenceIndex(starts: MdPosition[], from: MdPosition): number {
  let found = -1;

  for (let index = 0; index < starts.length; index++) {
    const start = starts[index];
    assertAtRuntime(start !== undefined);
    if (comesBefore(from, start)) break;
    found = index;
  }

  return found;
}

function sentenceStarts(mdRows: MdRow[]): MdPosition[] {
  const starts: MdPosition[] = [];
  let inSentence = false;

  for (let mdRow = 0; mdRow < mdRows.length; mdRow++) {
    const row = mdRowAt(mdRows, mdRow);
    if (rowIsBlank(row)) {
      inSentence = false;
      continue;
    }

    for (let mdCol = 0; mdCol < row.length; mdCol++) {
      const cell = row[mdCol];
      assertAtRuntime(cell !== undefined);
      if (!inSentence) {
        if (cell.ch === " ") continue;
        starts.push({ mdRow, mdCol });
        inSentence = true;
      }

      const end = sentenceEnd(row, mdCol);
      if (end !== null) {
        mdCol = end;
        inSentence = false;
      }
    }
  }

  return starts;
}

function sentenceEnd(mdRow: MdRow, mdCol: number): number | null {
  const cell = mdRow[mdCol];
  assertAtRuntime(cell !== undefined);
  if (!SENTENCE_TERMINATORS.has(cell.ch)) return null;

  let end = mdCol;
  while (end + 1 < mdRow.length) {
    const next = mdRow[end + 1];
    assertAtRuntime(next !== undefined);
    if (!SENTENCE_CLOSERS.has(next.ch)) break;
    end++;
  }

  if (end + 1 < mdRow.length) {
    const after = mdRow[end + 1];
    assertAtRuntime(after !== undefined);
    if (after.ch !== " ") return null;
  }

  return end;
}

function runStart(mdRow: MdRow, options: CellRunOptions): number {
  const { mdCol, cellClass } = options;
  const runClass = cellClass(mdRow, mdCol);
  let start = mdCol;

  while (start > 0 && cellClass(mdRow, start - 1) === runClass) start--;

  return start;
}

function runEnd(mdRow: MdRow, options: CellRunOptions): number {
  const { mdCol, cellClass } = options;
  const runClass = cellClass(mdRow, mdCol);
  let end = mdCol;

  while (end + 1 < mdRow.length && cellClass(mdRow, end + 1) === runClass) {
    end++;
  }

  return end;
}

function skipBlanks(mdRow: MdRow, mdCol: number): number {
  let col = mdCol;

  while (col < mdRow.length && cellIsBlank(mdRow, col)) col++;

  return col;
}
