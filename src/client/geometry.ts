import type { MdLine, ScreenCell } from "#src/shared/types.ts";

export interface ScreenGeometry {
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
}

export interface Viewport {
  topRow: number;
  rows: number;
}

export function fitScreenGeometry(
  cell: { cellW: number; cellH: number },
  box: { width: number; height: number },
): ScreenGeometry {
  return {
    cellW: cell.cellW,
    cellH: cell.cellH,
    cols: Math.floor(box.width / cell.cellW),
    rows: Math.floor((box.height - cell.cellH) / cell.cellH),
  };
}

export interface MdRow {
  lineIndex: number;
  startCol: number;
  cells: ScreenCell[];
  length: number;
}

export function layoutMdRows(lines: MdLine[], cols: number): MdRow[] {
  return lines.flatMap((line, lineIndex) => wrap(line, { cols, lineIndex }));
}

export function wrap(
  line: MdLine,
  options: { cols: number; lineIndex: number },
): MdRow[] {
  const props = { lineIndex: options.lineIndex };
  const rows: MdRow[] = [];
  let start = 0;

  while (start < line.length) {
    const rest = line.slice(start);

    if (rest.length <= options.cols) {
      rows.push(
        padRow(rest, { ...props, startCol: start, cols: options.cols }),
      );
      break;
    }

    const chunk = rest.slice(0, options.cols);
    const spaceAt = chunk.findLastIndex((cell) => cell.ch === " ");
    const end = spaceAt === -1 ? options.cols : spaceAt + 1;

    rows.push(
      padRow(line.slice(start, start + end), {
        ...props,
        startCol: start,
        cols: options.cols,
      }),
    );
    start += end;
  }

  if (rows.length === 0) {
    rows.push(padRow([], { ...props, startCol: 0, cols: options.cols }));
  }

  return rows;
}

function padRow(
  cells: ScreenCell[],
  options: { lineIndex: number; startCol: number; cols: number },
): MdRow {
  const padding: ScreenCell[] = Array.from(
    { length: options.cols - cells.length },
    () => ({ ch: " ", group: "text" }),
  );

  return {
    lineIndex: options.lineIndex,
    startCol: options.startCol,
    cells: [...cells, ...padding],
    length: cells.length,
  };
}
