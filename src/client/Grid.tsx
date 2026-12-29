import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "@tanstack/redact";
import {
  createScreenLayoutStore,
  gutterBandCols,
  gutterText,
  gutterWidth,
  snapScrollOffset,
  watchDevicePixelRatio,
  type CellSize,
  type ContainerBox,
  type Point,
  type ScreenGeometry,
  type ScreenRow,
} from "#src/client/geometry.ts";
import {
  clampMdCursor,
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
  selectPressHandled,
  selectStatusText,
  statusWidths,
  type GlideCursorEffect,
  type GridContext,
  type GridEffect,
} from "#src/client/grid-state.ts";
import { createGridStore } from "#src/client/grid-store.ts";
import { loadMdCursor, storeMdCursor } from "#src/client/cursor-storage.ts";
import {
  shouldAutoOpenHelp,
  storeHelpSeen,
  storeKeymapsSeenOnHomepage,
} from "#src/client/help.ts";
import { createCoarsePointerStore } from "#src/client/pointer.ts";
import { groupKeymap, pendingFindMotion } from "#src/client/keys.ts";
import {
  activeLinkColumns,
  linkAt,
  linkRunSegments,
  type LinkBrowser,
} from "#src/client/links.ts";
import {
  glideDuration,
  glideOffset,
  glideTransform,
  shouldGlide,
} from "#src/client/glide.ts";
import { toggleTheme } from "#src/client/theme.ts";
import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { Page, ScreenCell } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";

const PROBE_TEXT = "AAAAAAAAAA";
const GRID_PADDING = 8;
const OVERSCAN = 4;
const CELL_WIDTH_PADDING = 1;
const CELL_HEIGHT_PADDING = 8;
const SCROLL_IDLE_MS = 120;
const NO_SCREEN_ROWS: ScreenRow[] = [];
const HELP_SECTIONS = groupKeymap();
const LINK_BROWSER: LinkBrowser = {
  assign: (route: string) => {
    window.location.assign(route);
  },
  openExternal: (url: string) => {
    window.open(url, "_blank", "noopener");
  },
};

const NO_ACTIVE_TARGETS: readonly string[] = [];

interface FindHighlight {
  mdRow: number;
  ranks: FindHighlightRanks;
}

function decodeRoute(pathname: string): string {
  const decoded = tryCatch(() => decodeURIComponent(pathname));
  return decoded.ok ? decoded.value : pathname;
}

function measureGrid(elements: {
  container: HTMLDivElement | null;
  scroll: HTMLDivElement | null;
  probe: HTMLSpanElement | null;
}): { cellSize: CellSize; box: ContainerBox } | null {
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

interface Glide {
  fromPixel: Point;
  toPixel: Point;
  durationMs: number;
}

interface ApplyEffectsOptions {
  scroll: HTMLDivElement;
  cellH: number;
  scrollToOffset: (offset: number) => void;
  glideCursor: (effect: GlideCursorEffect) => void;
}

function applyEffects(
  effects: GridEffect[],
  options: ApplyEffectsOptions,
): void {
  for (const effect of effects) {
    switch (effect.type) {
      case "snap-scroll":
        snapScroll(options.scroll, effect.scrollTop);
        break;
      case "scroll-to-row":
        options.scrollToOffset(effect.topScreenRow * options.cellH);
        break;
      case "assign":
        LINK_BROWSER.assign(effect.route);
        break;
      case "open-external":
        LINK_BROWSER.openExternal(effect.url);
        break;
      case "toggle-theme":
        toggleTheme({
          root: document.documentElement,
          storage: window.localStorage,
        });
        break;
      case "persist-cursor":
        storeMdCursor({
          storage: window.localStorage,
          mdCursor: effect.mdCursor,
        });
        break;
      case "mark-help-seen":
        storeHelpSeen({ storage: window.localStorage });
        break;
      case "glide-cursor":
        options.glideCursor(effect);
        break;
    }
  }
}

// The scroll box eases onto the Row boundary itself: the browser's smooth
// scroll yields to a wheel, a touch or a new scroll and lands on the offset
// exactly (§11.3).
function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function snapScroll(scroll: HTMLDivElement, offset: number): void {
  if (prefersReducedMotion()) {
    scroll.scrollTop = offset;
    return;
  }

  scroll.scrollTo({ top: offset, behavior: "smooth" });
}

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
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
    createCoarsePointerStore({
      matchMedia: (query) => window.matchMedia(query),
    }),
  );
  const coarsePointer = useSyncExternalStore(
    coarsePointerStore.subscribe,
    coarsePointerStore.getSnapshot,
  );
  const route = decodeRoute(window.location.pathname);
  const [glide, setGlide] = useState<Glide | null>(null);
  const [store] = useState(() =>
    createGridStore({
      initialState: initialState({
        mdCursor: coarsePointer
          ? null
          : clampMdCursor(page.lines, {
              mdCursor: loadMdCursor({ storage: window.localStorage }),
            }),
        helpOpen: shouldAutoOpenHelp({
          storage: window.localStorage,
          matchMedia: (query) => window.matchMedia(query),
          route,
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
  const helpOpen = state.helpOpen;
  const [topRow, setTopRow] = useState(0);
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null);

  useLayoutEffect(() => {
    storeKeymapsSeenOnHomepage({ storage: window.localStorage, route });
  }, [route]);

  useEffect(() => {
    store.dispatch({
      type: "cursor-mode",
      mdCursor: coarsePointer
        ? null
        : clampMdCursor(page.lines, {
            mdCursor: loadMdCursor({ storage: window.localStorage }),
          }),
    });
  }, [coarsePointer, page.lines, store]);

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

  useLayoutEffect(() => {
    applyRef.current = (effects) => {
      if (geometry === null) return;
      const scroll = scrollRef.current;
      if (scroll === null) return;

      applyEffects(effects, {
        scroll,
        cellH: geometry.cellH,
        scrollToOffset: (offset) => {
          virtualizer.scrollToOffset(offset, { align: "start" });
        },
        glideCursor: (effect) => {
          if (
            !shouldGlide({
              reducedMotion: prefersReducedMotion(),
              coarsePointer,
              helpOpen,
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
    };
  });

  const contextAt = useCallback(
    (scroll: HTMLDivElement): GridContext | null =>
      geometry === null
        ? null
        : {
            mdRows: page.lines,
            screenRows,
            geometry,
            scrollTop: scroll.scrollTop,
          },
    [geometry, page.lines, screenRows],
  );

  const closeHelp = useCallback(() => {
    store.dispatch({ type: "help-closed" });
  }, [store]);

  const endGlide = useCallback(() => {
    setGlide(null);
  }, []);

  const publishTopRow = useCallback((context: GridContext) => {
    setTopRow(
      snapScrollOffset(context.scrollTop, {
        cellH: context.geometry.cellH,
      }).topScreenRow,
    );
  }, []);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (coarsePointer || mdCursor === null || screenRows.length === 0) return;
    if (scroll === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const context = contextAt(scroll);
      if (context === null) return;

      if (selectPressHandled(store.getState(), event)) event.preventDefault();

      store.dispatch({
        type: "press",
        press: event,
        repeat: event.repeat,
        context,
      });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [coarsePointer, contextAt, mdCursor, screenRows, store]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (helpOpen || scroll === null) return;

    let idleTimer: number | null = null;
    const clearIdleTimer = () => {
      if (idleTimer === null) return;
      window.clearTimeout(idleTimer);
      idleTimer = null;
    };
    const settleNow = () => {
      clearIdleTimer();
      const context = contextAt(scroll);
      if (context === null) return;

      publishTopRow(context);
      store.dispatch({ type: "scroll-settled", context });
    };
    const onScroll = () => {
      clearIdleTimer();
      const context = contextAt(scroll);
      if (context !== null) publishTopRow(context);
      idleTimer = window.setTimeout(settleNow, SCROLL_IDLE_MS);
    };

    scroll.addEventListener("scrollend", settleNow);
    scroll.addEventListener("scroll", onScroll);
    window.addEventListener("wheel", endGlide);
    window.addEventListener("touchmove", endGlide);

    return () => {
      scroll.removeEventListener("scrollend", settleNow);
      scroll.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", endGlide);
      window.removeEventListener("touchmove", endGlide);
      clearIdleTimer();
    };
  }, [contextAt, endGlide, helpOpen, publishTopRow, store]);

  useEffect(() => {
    if (helpOpen) return;
    containerRef.current?.focus();
  }, [helpOpen]);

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

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    const observer = new ResizeObserver(layoutStore.refresh);
    observer.observe(container);

    const stopDprWatch = watchDevicePixelRatio({
      currentDpr: () => window.devicePixelRatio,
      matchMedia: (query) => window.matchMedia(query),
      onChange: layoutStore.refresh,
    });

    void document.fonts.ready.then(layoutStore.refresh);

    layoutStore.refresh();

    return () => {
      observer.disconnect();
      stopDprWatch();
    };
  }, [layoutStore]);

  useLayoutEffect(() => {
    if (helpOpen) return;

    layoutStore.flush({
      measure: () => {
        virtualizer.measure();
      },
      revealCursor: () => {
        const scroll = scrollRef.current;
        if (scroll === null) return;
        const context = contextAt(scroll);
        if (context === null) return;

        store.dispatch({ type: "reflow", context });
      },
    });
  }, [layoutStore, contextAt, virtualizer, helpOpen, store]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll === null) return;
    const context = contextAt(scroll);
    if (context === null) return;

    publishTopRow(context);
    if (helpOpen) return;

    store.dispatch({ type: "scroll-settled", context });
  }, [helpOpen, contextAt, publishTopRow, store]);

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
      <HelpDialog open={helpOpen} onClose={closeHelp} />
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

const RowView = memo(function RowView({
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
});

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

interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
}

function HelpDialog({ open, onClose }: HelpDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const syncClosed = () => {
    if (dialogRef.current?.open === true) return;
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      data-help=""
      onClose={syncClosed}
      onClick={(event) => {
        const dialog = dialogRef.current;
        if (dialog === null) return;

        const box = dialog.getBoundingClientRect();
        const inside =
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom;
        if (!inside) onClose();
      }}
    >
      <h1 data-help-heading="">Keymaps</h1>
      <p data-help-intro="">
        This site is navigated with vim normal-mode keybindings - or a mouse if
        you prefer!
      </p>
      {HELP_SECTIONS.map((section) => (
        <div key={section.group} data-help-group={section.group}>
          <h2>{section.heading}</h2>
          {section.entries.map((entry) => {
            const keysLabel = entry.keys.join("/");
            return (
              <div key={keysLabel} data-help-row="">
                <span data-help-keys="">{keysLabel}</span>
                <span data-help-description="">{entry.description}</span>
              </div>
            );
          })}
        </div>
      ))}
    </dialog>
  );
}
