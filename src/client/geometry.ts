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

export interface Point {
  x: number;
  y: number;
}

export interface ContainerBox {
  width: number;
  height: number;
}

export interface Viewport {
  topScreenRow: number;
  rows: number;
}

export function revealViewport(
  viewport: Viewport,
  options: { cursorScreenRow: number },
): Viewport {
  const rows = Math.max(viewport.rows, 1);

  if (options.cursorScreenRow < viewport.topScreenRow) {
    return { topScreenRow: options.cursorScreenRow, rows: viewport.rows };
  }
  if (options.cursorScreenRow >= viewport.topScreenRow + rows) {
    return {
      topScreenRow: options.cursorScreenRow - rows + 1,
      rows: viewport.rows,
    };
  }

  return viewport;
}

export interface SnappedScroll {
  topScreenRow: number;
  scrollTop: number;
}

export function snapScrollOffset(
  scrollTop: number,
  options: { cellH: number },
): SnappedScroll {
  const topScreenRow = Math.round(scrollTop / options.cellH);

  return { topScreenRow, scrollTop: topScreenRow * options.cellH };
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

export interface DprQuery {
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

export interface WatchDevicePixelRatioOptions {
  currentDpr: () => number;
  matchMedia: (query: string) => DprQuery;
  onChange: () => void;
}

export function watchDevicePixelRatio(
  options: WatchDevicePixelRatioOptions,
): () => void {
  let query = options.matchMedia(dprQuery(options.currentDpr()));

  const onQueryChange = () => {
    query.removeEventListener("change", onQueryChange);
    query = options.matchMedia(dprQuery(options.currentDpr()));
    query.addEventListener("change", onQueryChange);
    options.onChange();
  };

  query.addEventListener("change", onQueryChange);

  return () => {
    query.removeEventListener("change", onQueryChange);
  };
}

function dprQuery(dpr: number): string {
  return `(resolution: ${String(dpr)}dppx)`;
}

export interface LayoutEffects {
  measure: () => void;
  revealCursor: () => void;
}

export interface ScreenLayoutStore {
  getSnapshot: () => ScreenLayout | null;
  subscribe: (listener: () => void) => () => void;
  refresh: () => void;
  flush: (effects: LayoutEffects) => void;
}

export interface CreateScreenLayoutStoreOptions {
  mdRows: MdRow[];
  measure: () => { cellSize: CellSize; box: ContainerBox } | null;
}

export function createScreenLayoutStore(
  options: CreateScreenLayoutStoreOptions,
): ScreenLayoutStore {
  let layout: ScreenLayout | null = null;
  let pendingMeasure = false;
  let pendingReveal = false;
  const listeners = new Set<() => void>();

  const publish = (next: ScreenLayout) => {
    layout = next;

    for (const listener of Array.from(listeners)) listener();
  };

  const refresh = () => {
    const measured = options.measure();
    if (measured === null) return;

    const result = recomputeScreenLayout(options.mdRows, {
      previous: layout,
      cellSize: measured.cellSize,
      box: measured.box,
    });

    pendingMeasure = pendingMeasure || result.cellSizeChanged;
    pendingReveal = pendingReveal || result.cursorNeedsScroll;
    publish(result.layout);
  };

  return {
    getSnapshot: () => layout,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    flush: (effects) => {
      if (layout === null) return;

      const steps: (() => void)[] = [];
      if (pendingMeasure) steps.push(effects.measure);
      if (pendingReveal) steps.push(effects.revealCursor);
      pendingMeasure = false;
      pendingReveal = false;

      for (const run of steps) run();
    },
  };
}
