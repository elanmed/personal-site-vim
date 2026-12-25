import { useHotkey } from "@tanstack/react-hotkeys";
import { useLayoutEffect, useRef, useState } from "@tanstack/redact";
import {
  fitGeometry,
  wrap,
  type Geometry,
  type WrappedRow,
} from "#src/client/geometry.ts";
import { toggleTheme } from "#src/client/theme.ts";
import type { Char, Page } from "#src/shared/types.ts";

const PROBE_TEXT = "AAAAAAAAAA";
const GRID_PADDING = 8;

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);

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
        <Rows page={page} geometry={geometry} />
      </div>
      <div
        data-status=""
        style={{ height: geometry === null ? 0 : geometry.cellH }}
      />
    </div>
  );
}

interface RowsProps {
  page: Page;
  geometry: Geometry | null;
}

function Rows({ page, geometry }: RowsProps) {
  if (geometry === null) return null;

  let screenRow = 0;

  return (
    <>
      {page.lines.flatMap((line, lineIndex) =>
        wrap(line, geometry.cols).map((row) => (
          <Row
            key={screenRow++}
            lineIndex={lineIndex}
            row={row}
            geometry={geometry}
          />
        )),
      )}
    </>
  );
}

interface RowProps {
  lineIndex: number;
  row: WrappedRow;
  geometry: Geometry;
}

function Row({ lineIndex, row, geometry }: RowProps) {
  return (
    <div
      data-row=""
      data-line={lineIndex}
      style={{ display: "flex", height: geometry.cellH }}
    >
      {row.cells.map((cell, cellIndex) => (
        <Cell key={cellIndex} cell={cell} geometry={geometry} />
      ))}
    </div>
  );
}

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
