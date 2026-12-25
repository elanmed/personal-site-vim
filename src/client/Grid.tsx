import { useHotkey } from "@tanstack/react-hotkeys";
import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "@tanstack/redact";
import {
  fitGeometry,
  layoutRows,
  type Geometry,
  type GridRow,
} from "#src/client/geometry.ts";
import { toggleTheme } from "#src/client/theme.ts";
import type { Char, Page } from "#src/shared/types.ts";

const PROBE_TEXT = "AAAAAAAAAA";
const GRID_PADDING = 16;
const OVERSCAN = 4;

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);

  const cols = geometry === null ? null : geometry.cols;
  const rows = useMemo(
    () => (cols === null ? [] : layoutRows(page.lines, cols)),
    [page.lines, cols],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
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
    const container = containerRef.current;
    const scroll = scrollRef.current;
    const probe = probeRef.current;
    if (container === null || scroll === null || probe === null) return;

    const probeRect = probe.getBoundingClientRect();

    setGeometry(
      fitGeometry(
        {
          cellW: probeRect.width / PROBE_TEXT.length,
          cellH: probeRect.height,
        },
        {
          width: scroll.clientWidth,
          height: container.clientHeight - GRID_PADDING * 2,
        },
      ),
    );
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
            <Rows
              rows={rows}
              items={virtualizer.getVirtualItems()}
              geometry={geometry}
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

interface RowsProps {
  rows: GridRow[];
  items: VirtualItem[];
  geometry: Geometry;
}

function Rows({ rows, items, geometry }: RowsProps) {
  return (
    <>
      {items.map((item) => {
        const row = rows[item.index];
        if (row === undefined) return null;

        return (
          <Row
            key={item.key}
            rowIndex={item.index}
            lineIndex={row.lineIndex}
            row={row}
            geometry={geometry}
            start={item.start}
          />
        );
      })}
    </>
  );
}

interface RowProps {
  rowIndex: number;
  lineIndex: number;
  row: GridRow;
  geometry: Geometry;
  start: number;
}

const Row = memo(function Row({
  rowIndex,
  lineIndex,
  row,
  geometry,
  start,
}: RowProps) {
  return (
    <div
      data-row={rowIndex}
      data-line={lineIndex}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        display: "flex",
        height: geometry.cellH,
        transform: `translateY(${String(start)}px)`,
      }}
    >
      {row.cells.map((cell, cellIndex) => (
        <Cell key={cellIndex} cell={cell} geometry={geometry} />
      ))}
    </div>
  );
});

interface CellProps {
  cell: Char;
  geometry: Geometry;
}

function Cell({ cell, geometry }: CellProps) {
  return (
    <span
      data-group={cell.group}
      style={{
        width: geometry.cellW,
        height: geometry.cellH,
      }}
    >
      {cell.ch}
    </span>
  );
}
