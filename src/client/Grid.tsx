import { useHotkey } from "@tanstack/react-hotkeys";
import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "@tanstack/redact";
import {
  fitScreenGeometry,
  layoutScreenRows,
  type ScreenRow,
  type ScreenGeometry,
} from "#src/client/geometry.ts";
import {
  clampMdCursor,
  moveMdCursor,
  toScreenCursor,
  type MdCursor,
  type ScreenCursor,
} from "#src/client/cursor.ts";
import { loadMdCursor, storeMdCursor } from "#src/client/cursor-storage.ts";
import { keyLabel, resolveKey } from "#src/client/keys.ts";
import { toggleTheme } from "#src/client/theme.ts";
import type { Page, ScreenCell } from "#src/shared/types.ts";

const PROBE_TEXT = "AAAAAAAAAA";
const GRID_PADDING = 16;
const OVERSCAN = 4;
const CELL_WIDTH_PADDING = 1;
const CELL_HEIGHT_PADDING = 8;

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const [geometry, setGeometry] = useState<ScreenGeometry | null>(null);
  const [mdCursor, setMdCursor] = useState<MdCursor>(() =>
    clampMdCursor(page.lines, {
      mdCursor: loadMdCursor({ storage: window.localStorage }),
    }),
  );
  const [pending, setPending] = useState("");

  const cols = geometry === null ? null : geometry.cols;
  const screenRows = useMemo(
    () => (cols === null ? [] : layoutScreenRows(page.lines, cols)),
    [page.lines, cols],
  );
  const screenCursor = useMemo(
    () =>
      screenRows.length === 0 ? null : toScreenCursor(screenRows, { mdCursor }),
    [screenRows, mdCursor],
  );

  useEffect(() => {
    const scroll = scrollRef.current;
    if (screenRows.length === 0 || geometry === null || scroll === null) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.altKey) return;

      const resolution = resolveKey({
        pending,
        label: keyLabel(event),
      });

      if (resolution.kind === "pending") {
        setPending(keyLabel(event));
        return;
      }

      setPending("");
      if (resolution.kind === "unmatched") return;

      event.preventDefault();

      setMdCursor((mdCursor) =>
        moveMdCursor({
          mdRows: page.lines,
          screenRows,
          mdCursor,
          motion: resolution.motion,
          viewport: {
            topScreenRow: Math.round(scroll.scrollTop / geometry.cellH),
            rows: geometry.rows,
          },
        }),
      );
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [page.lines, screenRows, geometry, pending]);

  useEffect(() => {
    storeMdCursor({ storage: window.localStorage, mdCursor });
  }, [mdCursor]);

  const virtualizer = useVirtualizer({
    count: screenRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => geometry?.cellH ?? 0,
    overscan: OVERSCAN,
  });

  useHotkey(
    "T",
    () => {
      toggleTheme({
        root: document.documentElement,
        storage: window.localStorage,
      });
    },
    { requireReset: true },
  );

  useLayoutEffect(() => {
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;

      const container = containerRef.current;
      const scroll = scrollRef.current;
      const probe = probeRef.current;
      if (container === null || scroll === null || probe === null) return;

      const probeRect = probe.getBoundingClientRect();

      setGeometry(
        fitScreenGeometry(
          {
            cellW: probeRect.width / PROBE_TEXT.length + CELL_WIDTH_PADDING,
            cellH: probeRect.height + CELL_HEIGHT_PADDING,
          },
          {
            width: scroll.clientWidth,
            height: container.clientHeight - GRID_PADDING * 2,
          },
        ),
      );
    };

    measure();
    void document.fonts.ready.then(measure);

    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (geometry === null) return;

    document.getElementById("root")?.setAttribute("data-app-ready", "");
  }, [geometry]);

  return (
    <div
      ref={containerRef}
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
          height: geometry === null ? 0 : geometry.rows * geometry.cellH,
        }}
      >
        <div
          style={{
            position: "relative",
            height: virtualizer.getTotalSize(),
          }}
        >
          {geometry === null ? null : (
            <RowViews
              screenRows={screenRows}
              items={virtualizer.getVirtualItems()}
              geometry={geometry}
              cursor={screenCursor}
            />
          )}
        </div>
      </div>
      <div
        data-status=""
        style={{ height: geometry === null ? 0 : geometry.cellH }}
      />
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
