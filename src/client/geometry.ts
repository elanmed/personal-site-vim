import type { MdLine, ScreenCell } from "#src/shared/types.ts";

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
  fromMdLine: number;
  fromMdCol: number;
  cells: ScreenCell[];
  usedCols: number;
}

export function layoutScreenRows(mdLines: MdLine[], cols: number): ScreenRow[] {
  return mdLines.flatMap((mdLine, fromMdLine) =>
    wrap(mdLine, { cols, fromMdLine }),
  );
}

export function wrap(
  line: MdLine,
  options: { cols: number; fromMdLine: number },
): ScreenRow[] {
  const props = { fromMdLine: options.fromMdLine };
  const rows: ScreenRow[] = [];
  let start = 0;

  while (start < line.length) {
    const rest = line.slice(start);

    if (rest.length <= options.cols) {
      rows.push(
        padRow(rest, { ...props, fromMdCol: start, cols: options.cols }),
      );
      break;
    }

    const chunk = rest.slice(0, options.cols);
    const spaceAt = chunk.findLastIndex((cell) => cell.ch === " ");
    const end = spaceAt === -1 ? options.cols : spaceAt + 1;

    rows.push(
      padRow(line.slice(start, start + end), {
        ...props,
        fromMdCol: start,
        cols: options.cols,
      }),
    );
    start += end;
  }

  if (rows.length === 0) {
    rows.push(padRow([], { ...props, fromMdCol: 0, cols: options.cols }));
  }

  return rows;
}

function padRow(
  cells: ScreenCell[],
  options: { fromMdLine: number; fromMdCol: number; cols: number },
): ScreenRow {
  const padding: ScreenCell[] = Array.from(
    { length: options.cols - cells.length },
    () => ({ ch: " ", group: "text" }),
  );

  return {
    fromMdLine: options.fromMdLine,
    fromMdCol: options.fromMdCol,
    cells: [...cells, ...padding],
    usedCols: cells.length,
  };
}
