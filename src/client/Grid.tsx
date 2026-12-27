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
  revealViewport,
  snapScrollOffset,
  watchDevicePixelRatio,
  type CellSize,
  type ContainerBox,
  type ScreenGeometry,
  type ScreenRow,
} from "#src/client/geometry.ts";
import {
  clampMdCursor,
  moveMdCursor,
  settleMdCursor,
  toScreenCursor,
  type MdCursor,
  type ScreenCursor,
} from "#src/client/cursor.ts";
import { loadMdCursor, storeMdCursor } from "#src/client/cursor-storage.ts";
import { shouldAutoOpenHelp, storeHelpSeen } from "#src/client/help.ts";
import {
  groupKeymap,
  isIgnoredPress,
  keyLabel,
  resolveHelpKey,
  resolveKey,
} from "#src/client/keys.ts";
import { toggleTheme } from "#src/client/theme.ts";
import type { MdRow, Page, ScreenCell } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";

const PROBE_TEXT = "AAAAAAAAAA";
const GRID_PADDING = 16;
const OVERSCAN = 4;
const CELL_WIDTH_PADDING = 1;
const CELL_HEIGHT_PADDING = 8;
const SCROLL_IDLE_MS = 120;
const NO_SCREEN_ROWS: ScreenRow[] = [];
const HELP_SECTIONS = groupKeymap();

function decodeRoute(pathname: string): string {
  const decoded = tryCatch(() => decodeURIComponent(pathname));
  return decoded.ok ? decoded.value : pathname;
}

interface StatusWidths {
  rowWidth: number;
  colWidth: number;
}

function statusWidths(lines: MdRow[]): StatusWidths {
  const maxCols = lines.reduce((max, line) => Math.max(max, line.length), 1);
  return {
    rowWidth: String(lines.length).length,
    colWidth: String(maxCols).length,
  };
}

interface StatusRowOptions {
  route: string;
  mdCursor: MdCursor;
  widths: StatusWidths;
}

function statusRowText({ route, mdCursor, widths }: StatusRowOptions): string {
  const row = String(mdCursor.mdRow + 1).padStart(widths.rowWidth, " ");
  const col = String(mdCursor.mdCol + 1).padEnd(widths.colWidth, " ");

  return `${route}  ${row}:${col}  NORMAL`;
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

function topScreenRowAt(scroll: HTMLDivElement, cellH: number): number {
  return snapScrollOffset(scroll.scrollTop, { cellH }).topScreenRow;
}

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const topScreenRowRef = useRef(0);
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
  const layoutState = useSyncExternalStore(
    layoutStore.subscribe,
    layoutStore.getSnapshot,
  );
  const layout = layoutState.layout;
  const [mdCursor, setMdCursor] = useState<MdCursor>(() =>
    clampMdCursor(page.lines, {
      mdCursor: loadMdCursor({ storage: window.localStorage }),
    }),
  );
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(() =>
    shouldAutoOpenHelp({
      storage: window.localStorage,
      matchMedia: (query) => window.matchMedia(query),
    }),
  );
  const closeHelp = useCallback(() => {
    setPending("");
    setHelpOpen(false);
    storeHelpSeen({ storage: window.localStorage });
  }, []);
  const settleScroll = useCallback(
    (options: {
      scroll: HTMLDivElement;
      geometry: ScreenGeometry;
      screenRows: ScreenRow[];
      mdCursor: MdCursor;
    }): { mdCursor: MdCursor; topScreenRow: number } => {
      const { scroll, geometry, screenRows, mdCursor } = options;
      const snapped = snapScrollOffset(scroll.scrollTop, {
        cellH: geometry.cellH,
      });

      if (scroll.scrollTop !== snapped.scrollTop) {
        scroll.scrollTop = snapped.scrollTop;
      }

      const previousTopScreenRow = topScreenRowRef.current;
      topScreenRowRef.current = snapped.topScreenRow;

      if (
        screenRows.length === 0 ||
        previousTopScreenRow === snapped.topScreenRow
      ) {
        return { mdCursor, topScreenRow: snapped.topScreenRow };
      }

      const settled = settleMdCursor(screenRows, {
        mdCursor,
        previousViewport: {
          topScreenRow: previousTopScreenRow,
          rows: geometry.rows,
        },
        nextViewport: {
          topScreenRow: snapped.topScreenRow,
          rows: geometry.rows,
        },
      });
      setMdCursor(settled);

      return { mdCursor: settled, topScreenRow: snapped.topScreenRow };
    },
    [],
  );

  const geometry = layout?.geometry ?? null;
  const screenRows = layout?.screenRows ?? NO_SCREEN_ROWS;
  const screenCursor = useMemo(
    () =>
      screenRows.length === 0 ? null : toScreenCursor(screenRows, { mdCursor }),
    [screenRows, mdCursor],
  );

  const cellH = geometry?.cellH ?? 0;
  const virtualizer = useVirtualizer({
    count: layout?.screenRows.length ?? 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => cellH,
    overscan: OVERSCAN,
  });

  useEffect(() => {
    const scroll = scrollRef.current;
    if (screenRows.length === 0 || geometry === null || scroll === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (isIgnoredPress(event)) return;

      setMessage(null);

      const label = keyLabel(event);

      if (helpOpen) {
        const helpAction = resolveHelpKey(label);
        if (helpAction === null) return;

        event.preventDefault();
        if (helpAction === "toggle-help" && event.repeat) return;
        closeHelp();
        return;
      }

      const settled = settleScroll({
        scroll,
        geometry,
        screenRows,
        mdCursor,
      });

      const resolution = resolveKey({
        pending,
        label,
      });

      if (resolution.kind === "pending") {
        setPending(label);
        return;
      }

      setPending("");
      if (resolution.kind === "unmatched") {
        setMessage(resolution.message);
        return;
      }

      event.preventDefault();

      if (resolution.kind === "action") {
        if (resolution.action === "toggle-theme") {
          if (event.repeat) return;
          toggleTheme({
            root: document.documentElement,
            storage: window.localStorage,
          });
        }
        if (resolution.action === "toggle-help") {
          if (event.repeat) return;
          setHelpOpen((open) => !open);
        }
        return;
      }

      const viewport = {
        topScreenRow: settled.topScreenRow,
        rows: geometry.rows,
      };
      const nextCursor = moveMdCursor({
        mdRows: page.lines,
        screenRows,
        mdCursor: settled.mdCursor,
        motion: resolution.motion,
        viewport,
      });
      setMdCursor(nextCursor);

      const cursorScreenRow = toScreenCursor(screenRows, {
        mdCursor: nextCursor,
      }).screenRow;
      const revealed = revealViewport(viewport, { cursorScreenRow });
      if (revealed.topScreenRow !== viewport.topScreenRow) {
        virtualizer.scrollToOffset(revealed.topScreenRow * geometry.cellH, {
          align: "start",
        });
        topScreenRowRef.current = revealed.topScreenRow;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    page.lines,
    screenRows,
    geometry,
    pending,
    helpOpen,
    closeHelp,
    mdCursor,
    settleScroll,
    virtualizer,
  ]);

  useEffect(() => {
    const scroll = scrollRef.current;
    if (helpOpen || scroll === null || geometry === null) return;

    let idleTimer: number | null = null;
    const clearIdleTimer = () => {
      if (idleTimer === null) return;
      window.clearTimeout(idleTimer);
      idleTimer = null;
    };
    const settleNow = () => {
      clearIdleTimer();
      settleScroll({ scroll, geometry, screenRows, mdCursor });
    };
    const onScroll = () => {
      clearIdleTimer();
      idleTimer = window.setTimeout(settleNow, SCROLL_IDLE_MS);
    };

    scroll.addEventListener("scrollend", settleNow);
    scroll.addEventListener("scroll", onScroll);

    return () => {
      scroll.removeEventListener("scrollend", settleNow);
      scroll.removeEventListener("scroll", onScroll);
      clearIdleTimer();
    };
  }, [settleScroll, helpOpen, geometry, screenRows, mdCursor]);

  useEffect(() => {
    storeMdCursor({ storage: window.localStorage, mdCursor });
  }, [mdCursor]);

  useEffect(() => {
    if (helpOpen) return;
    containerRef.current?.focus();
  }, [helpOpen]);

  const route = decodeRoute(window.location.pathname);
  const widths = useMemo(() => statusWidths(page.lines), [page.lines]);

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
    if (layoutState.layout === null) return;
    if (!layoutState.resizeCells && !layoutState.cursorNeedsScroll) return;

    if (layoutState.resizeCells) {
      virtualizer.measure();
    }

    if (layoutState.cursorNeedsScroll && screenCursor !== null) {
      virtualizer.scrollToIndex(screenCursor.screenRow, { align: "auto" });
      const scroll = scrollRef.current;
      if (scroll !== null) {
        topScreenRowRef.current = topScreenRowAt(
          scroll,
          layoutState.layout.geometry.cellH,
        );
      }
    }

    layoutStore.settle();
  }, [layoutStore, layoutState, screenCursor, virtualizer, helpOpen]);

  useLayoutEffect(() => {
    if (geometry === null) return;
    const scroll = scrollRef.current;
    if (scroll === null) return;

    topScreenRowRef.current = topScreenRowAt(scroll, geometry.cellH);
  }, [geometry]);

  useLayoutEffect(() => {
    if (helpOpen) return;
    const scroll = scrollRef.current;
    if (scroll === null || geometry === null) return;

    settleScroll({ scroll, geometry, screenRows, mdCursor });
  }, [helpOpen, settleScroll, geometry, screenRows, mdCursor]);

  useLayoutEffect(() => {
    if (layout === null) return;

    document.getElementById("root")?.setAttribute("data-app-ready", "");
  }, [layout]);

  return (
    <div
      ref={containerRef}
      data-grid=""
      tabIndex={-1}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        boxSizing: "border-box",
        padding: GRID_PADDING,
        color: "inherit",
        fontFamily: '"Comic Mono", monospace',
        whiteSpace: "pre",
        outline: "none",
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
            />
          )}
        </div>
      </div>
      <div
        data-status=""
        data-group="StatusLine"
        style={{
          height: cellH,
          lineHeight: `${String(cellH)}px`,
        }}
      >
        {message ?? statusRowText({ route, mdCursor, widths })}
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
}

function RowViews({ screenRows, items, geometry, cursor }: RowViewsProps) {
  return (
    <>
      {items.map((item) => {
        const screenRow = screenRows[item.index];
        if (screenRow === undefined) return null;

        const cursorCol =
          cursor?.screenRow === item.index ? cursor.screenCol : null;

        return (
          <RowView
            key={item.key}
            screenRowIndex={item.index}
            screenRow={screenRow}
            geometry={geometry}
            offsetY={item.start}
            cursorCol={cursorCol}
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
}

const RowView = memo(function RowView({
  screenRowIndex,
  screenRow,
  geometry,
  offsetY,
  cursorCol,
}: RowViewProps) {
  return (
    <div
      data-row={screenRowIndex}
      data-line={screenRow.fromMdRow}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        display: "flex",
        height: geometry.cellH,
        transform: `translateY(${String(offsetY)}px)`,
      }}
    >
      {screenRow.cells.map((cell, cellIndex) => (
        <ScreenCellSpan
          key={cellIndex}
          cell={cell}
          geometry={geometry}
          isCursor={cellIndex === cursorCol}
        />
      ))}
    </div>
  );
});

interface ScreenCellSpanProps {
  cell: ScreenCell;
  geometry: ScreenGeometry;
  isCursor: boolean;
}

function ScreenCellSpan({ cell, geometry, isCursor }: ScreenCellSpanProps) {
  return (
    <span
      data-group={isCursor ? "Cursor" : cell.group}
      style={{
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
