import type { MdRow, ScreenCell } from "#src/shared/types.ts";

export interface ScreenGeometry {
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
}

export interface Viewport {
  topScreenRow: number;
  rows: number;
}

export function fitScreenGeometry(
  cellSize: { cellW: number; cellH: number },
  box: { width: number; height: number },
): ScreenGeometry {
  return {
    cellW: cellSize.cellW,
    cellH: cellSize.cellH,
    cols: Math.floor(box.width / cellSize.cellW),
    rows: Math.floor((box.height - cellSize.cellH) / cellSize.cellH),
  };
}

export interface ScreenRow {
  fromMdRow: number;
  fromMdCol: number;
  cells: ScreenCell[];
  usedCols: number;
}

export function layoutScreenRows(mdRows: MdRow[], cols: number): ScreenRow[] {
  return mdRows.flatMap((mdRow, fromMdRow) =>
    wrap(mdRow, { cols, fromMdRow }),
  );
}

export function wrap(
  line: MdRow,
  options: { cols: number; fromMdRow: number },
): ScreenRow[] {
  const rows: ScreenRow[] = [];
  let start = 0;

  while (start < line.length) {
    const rest = line.slice(start);

    if (rest.length <= options.cols) {
      rows.push(
        padRow(rest, {
          fromMdRow: options.fromMdRow,
          fromMdCol: start,
          cols: options.cols,
        }),
      );
      break;
    }

    const chunk = rest.slice(0, options.cols);
    const spaceAt = chunk.findLastIndex((cell) => cell.ch === " ");
    const end = spaceAt === -1 ? options.cols : spaceAt + 1;

    rows.push(
      padRow(line.slice(start, start + end), {
        fromMdRow: options.fromMdRow,
        fromMdCol: start,
        cols: options.cols,
      }),
    );
    start += end;
  }

  if (rows.length === 0) {
    rows.push(
      padRow([], {
        fromMdRow: options.fromMdRow,
        fromMdCol: 0,
        cols: options.cols,
      }),
    );
  }

  return rows;
}

function padRow(
  cells: ScreenCell[],
  options: { fromMdRow: number; fromMdCol: number; cols: number },
): ScreenRow {
  const padding: ScreenCell[] = Array.from(
    { length: options.cols - cells.length },
    () => ({ ch: " ", group: "text" }),
  );

  return {
    fromMdRow: options.fromMdRow,
    fromMdCol: options.fromMdCol,
    cells: [...cells, ...padding],
    usedCols: cells.length,
  };
}
