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
