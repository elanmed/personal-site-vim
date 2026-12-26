import type { MdRow, ScreenCell } from "#src/shared/types.ts";

export interface ScreenGeometry {
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
}

export interface CellSize {
  cellW: number;
  cellH: number;
}

export interface ContainerBox {
  width: number;
  height: number;
}

export interface Viewport {
  topScreenRow: number;
  rows: number;
}

export function fitScreenGeometry(
  cellSize: CellSize,
  box: ContainerBox,
): ScreenGeometry {
  return {
    cellW: cellSize.cellW,
    cellH: cellSize.cellH,
    cols: Math.floor(box.width / cellSize.cellW),
    rows: Math.floor((box.height - cellSize.cellH) / cellSize.cellH),
  };
}

export interface ScreenRow {
  fromMdRow: number;
  fromMdCol: number;
  cells: ScreenCell[];
  usedCols: number;
}

export function layoutScreenRows(mdRows: MdRow[], cols: number): ScreenRow[] {
  return mdRows.flatMap((mdRow, fromMdRow) => wrap(mdRow, { cols, fromMdRow }));
}

export function wrap(
  line: MdRow,
  options: { cols: number; fromMdRow: number },
): ScreenRow[] {
  const rows: ScreenRow[] = [];
  let start = 0;

  while (start < line.length) {
    const rest = line.slice(start);

    if (rest.length <= options.cols) {
      rows.push(
        padRow(rest, {
          fromMdRow: options.fromMdRow,
          fromMdCol: start,
          cols: options.cols,
        }),
      );
      break;
    }

    const chunk = rest.slice(0, options.cols);
    const spaceAt = chunk.findLastIndex((cell) => cell.ch === " ");
    const end = spaceAt === -1 ? options.cols : spaceAt + 1;

    rows.push(
      padRow(line.slice(start, start + end), {
        fromMdRow: options.fromMdRow,
        fromMdCol: start,
        cols: options.cols,
      }),
    );
    start += end;
  }

  if (rows.length === 0) {
    rows.push(
      padRow([], {
        fromMdRow: options.fromMdRow,
        fromMdCol: 0,
        cols: options.cols,
      }),
    );
  }

  return rows;
}

function padRow(
  cells: ScreenCell[],
  options: { fromMdRow: number; fromMdCol: number; cols: number },
): ScreenRow {
  const padding: ScreenCell[] = Array.from(
    { length: options.cols - cells.length },
    () => ({ ch: " ", group: "text" }),
  );

  return {
    fromMdRow: options.fromMdRow,
    fromMdCol: options.fromMdCol,
    cells: [...cells, ...padding],
    usedCols: cells.length,
  };
}

export interface ScreenLayout {
  mdRows: MdRow[];
  geometry: ScreenGeometry;
  screenRows: ScreenRow[];
  windowHeight: number;
  contentHeight: number;
}

export interface RecomputeScreenLayoutOptions {
  previous: ScreenLayout | null;
  cellSize: CellSize;
  box: ContainerBox;
}

export interface ScreenLayoutUpdate {
  layout: ScreenLayout;
  cellSizeChanged: boolean;
  cursorNeedsScroll: boolean;
}

export function recomputeScreenLayout(
  mdRows: MdRow[],
  options: RecomputeScreenLayoutOptions,
): ScreenLayoutUpdate {
  const { previous, cellSize, box } = options;
  const geometry = fitScreenGeometry(cellSize, box);
  const cellSizeChanged = didCellSizeChange(previous, geometry);
  const rewrap = needsRewrap(previous, { mdRows, cols: geometry.cols });
  const rowsChanged = didRowsChange(previous, geometry);
  const cursorNeedsScroll = shouldScrollCursorIntoView({
    rewrap,
    rowsChanged,
    cellSizeChanged,
  });
  const screenRows = resolveScreenRows(previous, {
    mdRows,
    cols: geometry.cols,
    rewrap,
  });
  return {
    layout: {
      mdRows,
      geometry,
      screenRows,
      windowHeight: geometry.rows * geometry.cellH,
      contentHeight: screenRows.length * geometry.cellH,
    },
    cellSizeChanged,
    cursorNeedsScroll,
  };
}

function didCellSizeChange(
  previous: ScreenLayout | null,
  geometry: ScreenGeometry,
): boolean {
  if (previous === null) return false;
  return (
    previous.geometry.cellW !== geometry.cellW ||
    previous.geometry.cellH !== geometry.cellH
  );
}

function needsRewrap(
  previous: ScreenLayout | null,
  options: { mdRows: MdRow[]; cols: number },
): boolean {
  if (previous === null) return true;
  // A new line array means new content even when cols is unchanged.
  if (previous.mdRows !== options.mdRows) return true;
  return previous.geometry.cols !== options.cols;
}

function didRowsChange(
  previous: ScreenLayout | null,
  geometry: ScreenGeometry,
): boolean {
  if (previous === null) return false;
  return previous.geometry.rows !== geometry.rows;
}

function shouldScrollCursorIntoView(options: {
  rewrap: boolean;
  rowsChanged: boolean;
  cellSizeChanged: boolean;
}): boolean {
  if (options.rewrap) return false;
  if (options.cellSizeChanged) return false;
  return options.rowsChanged;
}

function resolveScreenRows(
  previous: ScreenLayout | null,
  options: { mdRows: MdRow[]; cols: number; rewrap: boolean },
): ScreenRow[] {
  if (previous === null || options.rewrap) {
    return layoutScreenRows(options.mdRows, options.cols);
  }
  return previous.screenRows;
}
