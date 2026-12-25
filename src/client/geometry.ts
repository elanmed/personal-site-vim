import type { Char, Line } from "#src/shared/types.ts";

export interface Geometry {
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
}

export function fitGeometry(
  cell: { cellW: number; cellH: number },
  box: { width: number; height: number },
): Geometry {
  return {
    cellW: cell.cellW,
    cellH: cell.cellH,
    cols: Math.floor(box.width / cell.cellW),
    rows: Math.floor((box.height - cell.cellH) / cell.cellH),
  };
}

export interface WrappedRow {
  startCol: number;
  cells: Char[];
  length: number;
}

export interface GridRow extends WrappedRow {
  lineIndex: number;
}

export function layoutRows(lines: Line[], cols: number): GridRow[] {
  return lines.flatMap((line, lineIndex) =>
    wrap(line, cols).map((row) => ({ ...row, lineIndex })),
  );
}

export function wrap(line: Line, cols: number): WrappedRow[] {
  const rows: WrappedRow[] = [];
  let start = 0;

  while (start < line.length) {
    const rest = line.slice(start);

    if (rest.length <= cols) {
      rows.push(padRow(rest, { startCol: start, cols }));
      break;
    }

    const chunk = rest.slice(0, cols);
    const spaceAt = chunk.findLastIndex((char) => char.ch === " ");
    const end = spaceAt === -1 ? cols : spaceAt + 1;

    rows.push(
      padRow(line.slice(start, start + end), { startCol: start, cols }),
    );
    start += end;
  }

  if (rows.length === 0) {
    rows.push(padRow([], { startCol: 0, cols }));
  }

  return rows;
}

function padRow(
  cells: Char[],
  { startCol, cols }: { startCol: number; cols: number },
): WrappedRow {
  const padding: Char[] = Array.from({ length: cols - cells.length }, () => ({
    ch: " ",
    group: "text",
  }));

  return { startCol, cells: [...cells, ...padding], length: cells.length };
}
