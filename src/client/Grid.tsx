import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "@tanstack/redact";
import {
  CELL_WIDTH_PADDING,
  createScreenLayoutStore,
  GRID_PADDING,
  gutterBandCols,
  gutterText,
  gutterWidth,
  measureGrid,
  PROBE_TEXT,
  progressBarFraction,
  type Point,
  type ScreenGeometry,
  type ScreenRow,
} from "#src/client/geometry.ts";
import {
  findHighlightRanks,
  screenCellAt,
  toScreenCursor,
  type FindHighlightRank,
  type FindHighlightRanks,
  type ScreenCursor,
} from "#src/client/cursor.ts";
import {
  effectsOf,
  initialState,
  interruptsGlide,
  selectStatusText,
  statusWidths,
  type GridEffect,
} from "#src/client/grid-state.ts";
import { createGridStore } from "#src/client/grid-store.ts";
import {
  NOTICE_SENTENCE,
  storeNoticeSeenOnHomepage,
} from "#src/client/notice.ts";
import { useNotice } from "#src/client/use-notice.ts";
import { createCoarsePointerStore } from "#src/client/pointer.ts";
import { pendingFindMotion } from "#src/client/keys.ts";
import {
  activeLinkColumns,
  linkAt,
  linkRunSegments,
} from "#src/client/links.ts";
import {
  glideDuration,
  glideOffset,
  glideTransform,
  shouldGlide,
} from "#src/client/glide.ts";
import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { Page, ScreenCell } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";
import { gridContext } from "#src/client/grid-context.ts";
import {
  mdCursorForPointer,
  useGridCursorMode,
} from "#src/client/use-grid-cursor-mode.ts";
import { useGridKeyboard } from "#src/client/use-grid-keyboard.ts";
import { useGridLayoutRefresh } from "#src/client/use-grid-layout-refresh.ts";
import { useGridReflow } from "#src/client/use-grid-reflow.ts";
import { useGridScrollRestore } from "#src/client/use-grid-scroll-restore.ts";
import { useGridScroll } from "#src/client/use-grid-scroll.ts";
import {
  prefersReducedMotion,
  useGridEffectApply,
} from "#src/client/use-grid-effect-apply.ts";

const OVERSCAN = 4;
const PROGRESS_BAR_HEIGHT = 3;
const NO_SCREEN_ROWS: ScreenRow[] = [];
const NO_ACTIVE_TARGETS: readonly string[] = [];

interface FindHighlight {
  mdRow: number;
  ranks: FindHighlightRanks;
}

function decodeRoute(pathname: string): string {
  const decoded = tryCatch(() => decodeURIComponent(pathname));
  return decoded.ok ? decoded.value : pathname;
}

const matchMedia = window.matchMedia.bind(window);

interface Glide {
  fromPixel: Point;
  toPixel: Point;
  durationMs: number;
}

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
  "use no memo"; // useVirtualizer returns functions the compiler cannot memoize
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const layoutStore = useMemo(
    () =>
      createScreenLayoutStore({
        mdRows: page.lines,
        measure: () =>
          measureGrid({
            container: containerRef.current,
            scroll: scrollRef.current,
            probe: probeRef.current,
          }),
      }),
    [page.lines],
  );
  const layout = useSyncExternalStore(
    layoutStore.subscribe,
    layoutStore.getSnapshot,
  );
  const applyRef = useRef<(effects: GridEffect[]) => void>(() => undefined);
  const [coarsePointerStore] = useState(() =>
    createCoarsePointerStore({ matchMedia }),
  );
  const coarsePointer = useSyncExternalStore(
    coarsePointerStore.subscribe,
    coarsePointerStore.getSnapshot,
  );
  const route = decodeRoute(window.location.pathname);
  const [glide, setGlide] = useState<Glide | null>(null);
  const noticeShown = useNotice({
    storage: window.localStorage,
    matchMedia,
    route,
  });
  const [store] = useState(() =>
    createGridStore({
      initialState: initialState({
        mdCursor: mdCursorForPointer({
          coarsePointer,
          mdRows: page.lines,
          storage: window.localStorage,
        }),
      }),
      listener: (action, previous, next) => {
        if (interruptsGlide(action)) setGlide(null);
        applyRef.current(effectsOf(previous, action, next));
      },
    }),
  );
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const mdCursor = state.mdCursor;
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null);

  useLayoutEffect(() => {
    storeNoticeSeenOnHomepage({ storage: window.localStorage, route });
  }, [route]);

  useGridCursorMode({
    coarsePointer,
    mdRows: page.lines,
    storage: window.localStorage,
    store,
  });

  const geometry = layout?.geometry ?? null;
  const screenRows = layout?.screenRows ?? NO_SCREEN_ROWS;
  const screenCursor = useMemo(
    () =>
      mdCursor === null || screenRows.length === 0
        ? null
        : toScreenCursor(screenRows, { mdCursor }),
    [mdCursor, screenRows],
  );
  const cursorCell = useMemo(
    () =>
      screenCursor === null ? null : screenCellAt(screenRows, screenCursor),
    [screenRows, screenCursor],
  );
  const cursorTarget = useMemo(
    () =>
      mdCursor === null ? null : (linkAt(page.lines, { mdCursor }) ?? null),
    [mdCursor, page.lines],
  );
  const activeTargets = useMemo(
    () =>
      [cursorTarget, hoveredTarget].filter(
        (target): target is string => target !== null,
      ),
    [cursorTarget, hoveredTarget],
  );
  const trackHover = (node: EventTarget | null) => {
    setHoveredTarget(
      node instanceof Element ? node.getAttribute("data-link") : null,
    );
  };

  const cellH = geometry?.cellH ?? 0;
  const virtualizer = useVirtualizer({
    count: layout?.screenRows.length ?? 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => cellH,
    overscan: OVERSCAN,
  });

  const scrollToOffset = useCallback(
    (offset: number) => {
      virtualizer.scrollToOffset(offset, { align: "start" });
    },
    [virtualizer],
  );

  useGridEffectApply({
    applyRef,
    route,
    geometry,
    scrollRef,
    scrollToOffset,
    glideCursor: (effect) => {
      assertAtRuntime(geometry !== null);
      if (
        !shouldGlide({
          reducedMotion: prefersReducedMotion(),
          coarsePointer,
        })
      ) {
        return;
      }

      setGlide({
        fromPixel: glideOffset(effect.from, { geometry }),
        toPixel: glideOffset(effect.to, { geometry }),
        durationMs: glideDuration(effect.from, effect.to),
      });
    },
  });

  // Grid is opted out of the compiler until 05, so its contextAt closure is memoized by hand
  const contextAt = useCallback(
    (scroll: HTMLDivElement) =>
      gridContext({
        geometry,
        mdRows: page.lines,
        screenRows,
        scrollTop: scroll.scrollTop,
      }),
    [geometry, page.lines, screenRows],
  );

  const endGlide = useCallback(() => {
    setGlide(null);
  }, []);

  useGridKeyboard({
    coarsePointer,
    mdCursor,
    screenRows,
    scrollRef,
    contextAt,
    store,
  });

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  const findHighlight = useMemo((): FindHighlight | null => {
    if (mdCursor === null) return null;
    const motion = pendingFindMotion(state.pending);
    if (motion === null) return null;
    const mdRow = page.lines[mdCursor.mdRow];
    if (mdRow === undefined) return null;

    return {
      mdRow: mdCursor.mdRow,
      ranks: findHighlightRanks(mdRow, {
        fromMdCol: mdCursor.mdCol,
        motion,
      }),
    };
  }, [mdCursor, page.lines, state.pending]);

  const widths = useMemo(() => statusWidths(page.lines), [page.lines]);
  const glideOverlay =
    glide === null || layout === null || cursorCell === null
      ? null
      : { glide, geometry: layout.geometry, ch: cursorCell.ch };

  useGridLayoutRefresh({ containerRef, layoutStore });

  useGridScrollRestore({
    coarsePointer,
    route,
    storage: window.localStorage,
    layout,
    mdCursor,
    scrollToOffset,
  });

  useGridReflow({
    layoutStore,
    scrollRef,
    contextAt,
    virtualizer,
    store,
  });

  const topRow = useGridScroll({
    scrollRef,
    contextAt,
    store,
    endGlide,
    glideTarget: window,
    timers: window,
  });

  const progress =
    geometry === null || screenRows.length <= geometry.rows
      ? null
      : progressBarFraction(topRow, {
          rows: geometry.rows,
          screenRowCount: screenRows.length,
        });

  useLayoutEffect(() => {
    if (layout === null) return;

    document.getElementById("root")?.setAttribute("data-app-ready", "");
  }, [layout]);

  return (
    <div
      ref={containerRef}
      data-grid=""
      data-cursor-row={screenCursor?.screenRow}
      data-cursor-col={screenCursor?.screenCol}
      data-cursor-ch={cursorCell?.ch}
      tabIndex={-1}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        boxSizing: "border-box",
        paddingTop: GRID_PADDING,
        color: "inherit",
        fontFamily: '"Comic Mono", monospace',
        whiteSpace: "pre",
        outline: "none",
        userSelect: "none",
      }}
    >
      <span
        ref={probeRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          visibility: "hidden",
          whiteSpace: "pre",
        }}
      >
        {PROBE_TEXT}
      </span>
      <div
        ref={scrollRef}
        data-grid-scroll=""
        data-top-row={topRow}
        data-visible-rows={geometry?.rows ?? 0}
        data-total-rows={screenRows.length}
        data-cols={geometry?.cols ?? 0}
        onMouseOver={(event) => {
          trackHover(event.target);
        }}
        onMouseOut={(event) => {
          trackHover(event.relatedTarget);
        }}
        onMouseDown={(event) => {
          if (event.button !== 0) return;
          const scroll = scrollRef.current;
          if (scroll === null) return;

          const rect = scroll.getBoundingClientRect();
          store.dispatch({
            type: "pointer-down",
            point: {
              x: event.clientX - rect.left,
              y: event.clientY - rect.top,
            },
          });
        }}
        onClick={(event) => {
          const scroll = scrollRef.current;
          if (scroll === null) return;
          const context = contextAt(scroll);
          if (context === null) return;

          const rect = scroll.getBoundingClientRect();
          store.dispatch({
            type: "click",
            point: {
              x: event.clientX - rect.left,
              y: event.clientY - rect.top,
            },
            context,
          });
        }}
        style={{
          overflowY: "auto",
          scrollbarGutter: "stable",
          height: layout === null ? 0 : layout.windowHeight,
        }}
      >
        <div
          style={{
            position: "relative",
            height: layout === null ? 0 : layout.contentHeight,
          }}
        >
          {layout === null ? null : (
            <RowViews
              screenRows={screenRows}
              items={virtualizer.getVirtualItems()}
              geometry={layout.geometry}
              cursor={screenCursor}
              cursorHidden={glideOverlay !== null}
              activeTargets={activeTargets}
              findHighlight={findHighlight}
            />
          )}
          {glideOverlay === null ? null : (
            <GlideOverlay
              key={glideOverlayKey(glideOverlay.glide)}
              glide={glideOverlay.glide}
              geometry={glideOverlay.geometry}
              ch={glideOverlay.ch}
              onLanded={endGlide}
            />
          )}
        </div>
      </div>
      <div
        data-status=""
        data-group="StatusLine"
        style={{
          display: "flex",
          justifyContent: "space-between",
          height: cellH,
          lineHeight: `${String(cellH)}px`,
          paddingLeft:
            geometry === null
              ? 0
              : gutterWidth(geometry.cellW, geometry.gutterCols),
        }}
      >
        {selectStatusText(state, { route, widths })}
        <span data-status-pending="">{state.pending}</span>
      </div>
      {progress === null ? null : (
        <div
          data-progress=""
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: PROGRESS_BAR_HEIGHT,
          }}
        >
          <div
            data-progress-fill=""
            style={{
              height: "100%",
              transform: `scaleX(${String(progress)})`,
            }}
          />
        </div>
      )}
      {noticeShown ? <p data-notice="">{NOTICE_SENTENCE}</p> : null}
    </div>
  );
}

interface RowViewsProps {
  screenRows: ScreenRow[];
  items: VirtualItem[];
  geometry: ScreenGeometry;
  cursor: ScreenCursor | null;
  cursorHidden: boolean;
  activeTargets: readonly string[];
  findHighlight: FindHighlight | null;
}

function RowViews({
  screenRows,
  items,
  geometry,
  cursor,
  cursorHidden,
  activeTargets,
  findHighlight,
}: RowViewsProps) {
  return (
    <>
      {items.map((item) => {
        const screenRow = screenRows[item.index];
        if (screenRow === undefined) return null;

        const cursorCol =
          !cursorHidden && cursor?.screenRow === item.index
            ? cursor.screenCol
            : null;
        const rowActiveTargets =
          activeLinkColumns(linkRunSegments(screenRow.cells), activeTargets)
            .size > 0
            ? activeTargets
            : NO_ACTIVE_TARGETS;
        const findRanks =
          findHighlight?.mdRow === screenRow.fromMdRow
            ? findHighlight.ranks
            : null;

        return (
          <RowView
            key={item.key}
            screenRowIndex={item.index}
            screenRow={screenRow}
            geometry={geometry}
            offsetY={item.start}
            cursorCol={cursorCol}
            cursorLine={cursor?.screenRow === item.index}
            activeTargets={rowActiveTargets}
            findRanks={findRanks}
            gutter={gutterText(screenRow, {
              previous: screenRows[item.index - 1],
              gutterCols: geometry.gutterCols,
            })}
          />
        );
      })}
    </>
  );
}

interface RowViewProps {
  screenRowIndex: number;
  screenRow: ScreenRow;
  geometry: ScreenGeometry;
  offsetY: number;
  cursorCol: number | null;
  cursorLine: boolean;
  activeTargets: readonly string[];
  findRanks: FindHighlightRanks | null;
  gutter: string;
}

function RowView({
  screenRowIndex,
  screenRow,
  geometry,
  offsetY,
  cursorCol,
  cursorLine,
  activeTargets,
  findRanks,
  gutter,
}: RowViewProps) {
  const activeCols = activeLinkColumns(
    linkRunSegments(screenRow.cells),
    activeTargets,
  );

  return (
    <div
      data-row={screenRowIndex}
      data-line={screenRow.fromMdRow}
      data-cursorline={cursorLine ? "" : undefined}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        display: "flex",
        height: geometry.cellH,
        transform: `translateY(${String(offsetY)}px)`,
      }}
    >
      <span
        data-gutter=""
        style={{
          flexShrink: 0,
          width: gutterWidth(
            geometry.cellW,
            gutterBandCols(geometry.gutterCols),
          ),
          height: geometry.cellH,
          lineHeight: `${String(geometry.cellH)}px`,
          letterSpacing: CELL_WIDTH_PADDING,
        }}
      >
        {gutter}
      </span>
      <span
        data-gutter-pad=""
        style={{
          flexShrink: 0,
          width: geometry.cellW,
          height: geometry.cellH,
        }}
      />
      {screenRow.cells.map((cell, cellIndex) => (
        <ScreenCellSpan
          key={cellIndex}
          cell={cell}
          geometry={geometry}
          isCursor={cellIndex === cursorCol}
          isActiveLink={activeCols.has(cellIndex)}
          findRank={
            findRanks !== null && cellIndex < screenRow.usedCols
              ? findRankAt(findRanks, screenRow.fromMdCol + cellIndex)
              : null
          }
        />
      ))}
    </div>
  );
}

function findRankAt(
  ranks: FindHighlightRanks,
  mdCol: number,
): FindHighlightRank | null {
  const rank = ranks[mdCol];
  assertAtRuntime(rank !== undefined);

  return rank;
}

interface ScreenCellSpanProps {
  cell: ScreenCell;
  geometry: ScreenGeometry;
  isCursor: boolean;
  isActiveLink: boolean;
  findRank: FindHighlightRank | null;
}

function ScreenCellSpan({
  cell,
  geometry,
  isCursor,
  isActiveLink,
  findRank,
}: ScreenCellSpanProps) {
  return (
    <span
      data-group={cell.group}
      data-link={cell.link}
      data-link-active={isActiveLink ? "" : undefined}
      data-cursor={isCursor ? "" : undefined}
      data-find-rank={findRank ?? undefined}
      style={{
        flexShrink: 0,
        width: geometry.cellW,
        height: geometry.cellH,
        lineHeight: `${String(geometry.cellH)}px`,
        textAlign: "center",
      }}
    >
      {cell.ch}
    </span>
  );
}

function glideOverlayKey(glide: Glide): string {
  const from = `${String(glide.fromPixel.x)},${String(glide.fromPixel.y)}`;
  const to = `${String(glide.toPixel.x)},${String(glide.toPixel.y)}`;

  return `${from}>${to}`;
}

interface GlideOverlayProps {
  glide: Glide;
  geometry: ScreenGeometry;
  ch: string;
  onLanded: () => void;
}

function GlideOverlay({ glide, geometry, ch, onLanded }: GlideOverlayProps) {
  const cursorRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const node = cursorRef.current;
    if (node === null) return;

    const animation = node.animate(
      [
        { transform: glideTransform(glide.fromPixel) },
        { transform: glideTransform(glide.toPixel) },
      ],
      { duration: glide.durationMs, easing: "ease-out" },
    );
    animation.onfinish = () => {
      onLanded();
    };

    return () => {
      animation.cancel();
    };
  }, [glide, onLanded]);

  return (
    <span
      ref={cursorRef}
      data-glide-overlay=""
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        pointerEvents: "none",
        width: geometry.cellW,
        height: geometry.cellH,
        lineHeight: `${String(geometry.cellH)}px`,
        textAlign: "center",
        transform: glideTransform(glide.toPixel),
      }}
    >
      {ch}
    </span>
  );
}
