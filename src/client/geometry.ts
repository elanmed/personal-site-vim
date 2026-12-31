import type { MdRow, ScreenCell } from "#src/shared/types.ts";

export interface ScreenGeometry {
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
  gutterCols: number;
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

export interface RestoredTopOptions {
  topScreenRow: number;
  cursorScreenRow: number;
  rows: number;
  screenRowCount: number;
}

export function restoredTopScreenRow(options: RestoredTopOptions): number {
  const topScreenRow = Math.min(
    options.topScreenRow,
    lastTopScreenRow({
      rows: options.rows,
      screenRowCount: options.screenRowCount,
    }),
  );

  return revealViewport(
    { topScreenRow, rows: options.rows },
    { cursorScreenRow: options.cursorScreenRow },
  ).topScreenRow;
}

export interface SnappedScroll {
  topScreenRow: number;
  scrollTop: number;
}

export function snapScrollOffset(
  scrollTop: number,
  options: { cellH: number },
): SnappedScroll {
  if (options.cellH === 0) return { topScreenRow: 0, scrollTop: 0 };

  const topScreenRow = Math.round(scrollTop / options.cellH);

  return { topScreenRow, scrollTop: topScreenRow * options.cellH };
}

export interface RowWindow {
  start: number;
  end: number;
}

export interface VisibleScreenRowRangeOptions {
  screenRowCount: number;
  cellH: number;
  scrollTop: number;
  viewportHeight: number;
  overscan: number;
}

export function visibleScreenRowRange(
  options: VisibleScreenRowRangeOptions,
): RowWindow {
  if (options.screenRowCount <= 0 || options.cellH <= 0) {
    return { start: 0, end: 0 };
  }

  const firstVisible = Math.floor(options.scrollTop / options.cellH);
  const lastVisible = Math.ceil(
    (options.scrollTop + options.viewportHeight) / options.cellH,
  );
  const start = Math.min(
    Math.max(firstVisible - options.overscan, 0),
    options.screenRowCount,
  );
  const end = Math.min(
    Math.max(lastVisible + options.overscan, start),
    options.screenRowCount,
  );

  return { start, end };
}

export interface SnapScrollBox {
  scrollTop: number;
  scrollTo(options: { top: number; behavior: "smooth" }): void;
}

// The scroll box eases onto the Row boundary itself: the browser's smooth
// scroll yields to a wheel, a touch or a new scroll and lands on the offset
// exactly (§11.3).
export function snapScroll(
  scroll: SnapScrollBox,
  options: { offset: number; reducedMotion: boolean },
): void {
  if (options.reducedMotion) {
    scroll.scrollTop = options.offset;
    return;
  }

  scroll.scrollTo({ top: options.offset, behavior: "smooth" });
}

export const PROBE_TEXT = "AAAAAAAAAA";
export const GRID_PADDING = 8;
export const CELL_WIDTH_PADDING = 1;
const CELL_HEIGHT_PADDING = 8;

export interface MeasureGridElements {
  container: { clientHeight: number } | null;
  scroll: { clientWidth: number } | null;
  probe: { getBoundingClientRect(): { width: number; height: number } } | null;
}

export interface GridMeasurement {
  cellSize: CellSize;
  box: ContainerBox;
}

export function measureGrid(
  elements: MeasureGridElements,
): GridMeasurement | null {
  const { container, scroll, probe } = elements;
  if (container === null || scroll === null || probe === null) return null;

  const probeRect = probe.getBoundingClientRect();

  return {
    cellSize: {
      cellW: probeRect.width / PROBE_TEXT.length + CELL_WIDTH_PADDING,
      cellH: probeRect.height + CELL_HEIGHT_PADDING,
    },
    box: {
      width: scroll.clientWidth,
      height: container.clientHeight - GRID_PADDING * 2,
    },
  };
}

export type ScrollAnchor = "top" | "middle" | "bottom";

export interface ScrollTopOptions {
  anchor: ScrollAnchor;
  cursorScreenRow: number;
  rows: number;
  screenRowCount: number;
}

export function scrollTopForAnchor(options: ScrollTopOptions): number {
  const rows = Math.max(options.rows, 1);
  const offset = anchorRowOffset(options.anchor, rows);

  return Math.min(
    Math.max(options.cursorScreenRow - offset, 0),
    lastTopScreenRow({ rows, screenRowCount: options.screenRowCount }),
  );
}

function lastTopScreenRow(options: {
  rows: number;
  screenRowCount: number;
}): number {
  return Math.max(options.screenRowCount - Math.max(options.rows, 1), 0);
}

function anchorRowOffset(anchor: ScrollAnchor, rows: number): number {
  if (anchor === "top") return 0;
  if (anchor === "middle") return Math.floor(rows / 2);
  return rows - 1;
}

export interface ProgressBarFractionOptions {
  rows: number;
  screenRowCount: number;
}

export function progressBarFraction(
  topRow: number,
  options: ProgressBarFractionOptions,
): number | null {
  const scrollRange = options.screenRowCount - options.rows;
  if (scrollRange <= 0) return null;

  return Math.min(Math.max(topRow / scrollRange, 0), 1);
}

const GUTTER_PAD_COLS = 1;
const GUTTER_SEPARATOR_COLS = 1;
const GUTTER_GAP_COLS = 1;
const GUTTER_FRAME_COLS =
  GUTTER_PAD_COLS + GUTTER_SEPARATOR_COLS + GUTTER_GAP_COLS;

function gutterDigitCols(mdRowCount: number): number {
  return String(mdRowCount).length;
}

function gutterColumnCount(mdRowCount: number): number {
  return gutterDigitCols(mdRowCount) + GUTTER_FRAME_COLS;
}

export function fitScreenGeometry(
  cellSize: CellSize,
  options: { box: ContainerBox; mdRowCount: number },
): ScreenGeometry {
  const gutterCols = gutterColumnCount(options.mdRowCount);
  const gutterW = gutterWidth(cellSize.cellW, gutterCols);

  return {
    cellW: cellSize.cellW,
    cellH: cellSize.cellH,
    cols: Math.max(
      1,
      Math.floor((options.box.width - gutterW) / cellSize.cellW),
    ),
    rows: Math.floor((options.box.height - cellSize.cellH) / cellSize.cellH),
    gutterCols,
  };
}

export function gutterWidth(cellW: number, gutterCols: number): number {
  return gutterCols * cellW;
}

export function gutterBandCols(gutterCols: number): number {
  return gutterCols - GUTTER_GAP_COLS;
}

function didGeometryChange(
  previous: ScreenGeometry,
  geometry: ScreenGeometry,
): boolean {
  return !sameGeometry(previous, geometry);
}

function sameGeometry(a: ScreenGeometry, b: ScreenGeometry): boolean {
  return (
    a.cellW === b.cellW &&
    a.cellH === b.cellH &&
    a.cols === b.cols &&
    a.rows === b.rows &&
    a.gutterCols === b.gutterCols
  );
}

export interface ScreenRow {
  fromMdRow: number;
  fromMdCol: number;
  cells: ScreenCell[];
  usedCols: number;
}

export function gutterText(
  screenRow: ScreenRow,
  options: { previous: ScreenRow | undefined; gutterCols: number },
): string {
  if (options.previous?.fromMdRow === screenRow.fromMdRow) {
    return " ".repeat(gutterBandCols(options.gutterCols));
  }

  const digitCols = options.gutterCols - GUTTER_FRAME_COLS;

  return ` ${String(screenRow.fromMdRow + 1).padStart(digitCols, " ")} `;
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
    const end = wrapBreakCol(chunk, options.cols);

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

function wrapBreakCol(chunk: MdRow, cols: number): number {
  const spaceAt = chunk.findLastIndex((cell) => cell.ch === " ");

  if (spaceAt === -1) return cols;
  return spaceAt + 1;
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

export function emptyScreenLayout(mdRows: MdRow[]): ScreenLayout {
  return {
    mdRows,
    geometry: { cellW: 0, cellH: 0, cols: 0, rows: 0, gutterCols: 0 },
    screenRows: [],
    windowHeight: 0,
    contentHeight: 0,
  };
}

export interface RowWindowForLayoutOptions {
  layout: ScreenLayout;
  scrollTop: number;
  overscan: number;
}

export function rowWindowForLayout(
  options: RowWindowForLayoutOptions,
): RowWindow {
  const { layout } = options;

  return visibleScreenRowRange({
    screenRowCount: layout.screenRows.length,
    cellH: layout.geometry.cellH,
    scrollTop: options.scrollTop,
    viewportHeight: layout.windowHeight,
    overscan: options.overscan,
  });
}

export interface RecomputeScreenLayoutOptions {
  previous: ScreenLayout;
  cellSize: CellSize;
  box: ContainerBox;
}

export interface ScreenLayoutUpdate {
  layout: ScreenLayout;
  cursorNeedsScroll: boolean;
}

export function recomputeScreenLayout(
  mdRows: MdRow[],
  options: RecomputeScreenLayoutOptions,
): ScreenLayoutUpdate {
  const { previous, cellSize, box } = options;
  const geometry = fitScreenGeometry(cellSize, {
    box,
    mdRowCount: mdRows.length,
  });
  const rewrap = needsRewrap(previous, { mdRows, cols: geometry.cols });
  const geometryChanged = didGeometryChange(previous.geometry, geometry);
  const cursorNeedsScroll = rewrap || geometryChanged;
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
    cursorNeedsScroll,
  };
}

function needsRewrap(
  previous: ScreenLayout,
  options: { mdRows: MdRow[]; cols: number },
): boolean {
  // A new line array means new content even when cols is unchanged.
  if (previous.mdRows !== options.mdRows) return true;
  return previous.geometry.cols !== options.cols;
}

function resolveScreenRows(
  previous: ScreenLayout,
  options: { mdRows: MdRow[]; cols: number; rewrap: boolean },
): ScreenRow[] {
  if (options.rewrap) {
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
  tryRevealCursor: () => boolean;
}

export interface ScreenLayoutSnapshot {
  layout: ScreenLayout;
  measured: boolean;
}

export interface ScreenLayoutStore {
  getSnapshot: () => ScreenLayoutSnapshot;
  subscribe: (listener: () => void) => () => void;
  refresh: (measurement: GridMeasurement) => void;
  flush: (effects: LayoutEffects) => void;
}

export interface CreateScreenLayoutStoreOptions {
  mdRows: MdRow[];
}

export function createScreenLayoutStore(
  options: CreateScreenLayoutStoreOptions,
): ScreenLayoutStore {
  let snapshot: ScreenLayoutSnapshot = {
    layout: emptyScreenLayout(options.mdRows),
    measured: false,
  };
  let pendingReveal = false;
  const listeners = new Set<() => void>();

  const publish = (next: ScreenLayout) => {
    snapshot = { layout: next, measured: true };

    for (const listener of Array.from(listeners)) listener();
  };

  const refresh = (measurement: GridMeasurement) => {
    const result = recomputeScreenLayout(options.mdRows, {
      previous: snapshot.layout,
      cellSize: measurement.cellSize,
      box: measurement.box,
    });

    pendingReveal = pendingReveal || result.cursorNeedsScroll;
    publish(result.layout);
  };

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    flush: (effects) => {
      if (pendingReveal) {
        const revealed = effects.tryRevealCursor();
        pendingReveal = !revealed;
      }
    },
  };
}
