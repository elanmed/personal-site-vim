import { useLayoutEffect, useRef, useState } from "@tanstack/redact";
import { fitGeometry, type Geometry } from "#src/client/geometry.ts";
import { wrap, type WrappedRow } from "#src/client/wrap.ts";
import type { Char, Page } from "#src/shared/types.ts";

const PROBE_TEXT = "AAAAAAAAAA";

interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);

  useLayoutEffect(() => {
    document.getElementById("root")?.setAttribute("data-app-ready", "");

    const container = containerRef.current;
    const probe = probeRef.current;
    if (container === null || probe === null) return;

    const probeRect = probe.getBoundingClientRect();

    setGeometry(
      fitGeometry(
        {
          cellW: probeRect.width / PROBE_TEXT.length,
          cellH: probeRect.height,
        },
        { width: container.clientWidth, height: container.clientHeight },
      ),
    );
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        height: "100dvh",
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
      <Rows page={page} geometry={geometry} />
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
      {page.lines.flatMap((line) =>
        wrap(line, geometry.cols).map((row) => (
          <Row key={screenRow++} row={row} geometry={geometry} />
        )),
      )}
    </>
  );
}

interface RowProps {
  row: WrappedRow;
  geometry: Geometry;
}

function Row({ row, geometry }: RowProps) {
  return (
    <div style={{ display: "flex" }}>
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
      style={{
        width: geometry.cellW,
        height: geometry.cellH,
      }}
    >
      {cell.ch}
    </span>
  );
}
