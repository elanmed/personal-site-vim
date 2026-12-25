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
  fitScreenGeometry,
  layoutMdRows,
  type MdRow,
  type ScreenGeometry,
} from "#src/client/geometry.ts";
import { toggleTheme } from "#src/client/theme.ts";
import type { Page, ScreenCell } from "#src/shared/types.ts";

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
  const [geometry, setGeometry] = useState<ScreenGeometry | null>(null);

  const cols = geometry === null ? null : geometry.cols;
  const mdRows = useMemo(
    () => (cols === null ? [] : layoutMdRows(page.lines, cols)),
    [page.lines, cols],
  );

  const virtualizer = useVirtualizer({
    count: mdRows.length,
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
      fitScreenGeometry(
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
            <ScreenRows
              mdRows={mdRows}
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

interface ScreenRowsProps {
  mdRows: MdRow[];
  items: VirtualItem[];
  geometry: ScreenGeometry;
}

function ScreenRows({ mdRows, items, geometry }: ScreenRowsProps) {
  return (
    <>
      {items.map((item) => {
        const mdRow = mdRows[item.index];
        if (mdRow === undefined) return null;

        return (
          <ScreenRow
            key={item.key}
            mdRowIndex={item.index}
            mdRow={mdRow}
            geometry={geometry}
            offsetY={item.start}
          />
        );
      })}
    </>
  );
}

interface ScreenRowProps {
  mdRowIndex: number;
  mdRow: MdRow;
  geometry: ScreenGeometry;
  offsetY: number;
}

const ScreenRow = memo(function ScreenRow({
  mdRowIndex,
  mdRow,
  geometry,
  offsetY,
}: ScreenRowProps) {
  return (
    <div
      data-row={mdRowIndex}
      data-line={mdRow.lineIndex}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        display: "flex",
        height: geometry.cellH,
        transform: `translateY(${String(offsetY)}px)`,
      }}
    >
      {mdRow.cells.map((cell, cellIndex) => (
        <ScreenCellSpan key={cellIndex} cell={cell} geometry={geometry} />
      ))}
    </div>
  );
});

interface ScreenCellSpanProps {
  cell: ScreenCell;
  geometry: ScreenGeometry;
}

function ScreenCellSpan({ cell, geometry }: ScreenCellSpanProps) {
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
