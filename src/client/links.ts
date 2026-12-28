import type { MdCursor } from "#src/client/cursor.ts";
import type { MdRow, ScreenCell } from "#src/shared/types.ts";

export function linkAt(
  mdRows: MdRow[],
  options: { mdCursor: MdCursor },
): string | undefined {
  const row = mdRows[options.mdCursor.mdRow];
  if (row === undefined) return undefined;

  return row[options.mdCursor.mdCol]?.link;
}

export interface LinkRunSegment {
  target: string;
  fromCol: number;
  toCol: number;
}

export function linkRunSegments(cells: ScreenCell[]): LinkRunSegment[] {
  const segments: LinkRunSegment[] = [];

  for (const [col, cell] of cells.entries()) {
    const link = cell.link;
    if (link === undefined) continue;

    const last = segments.at(-1);
    if (last?.target === link && last.toCol === col - 1) {
      last.toCol = col;
      continue;
    }

    segments.push({ target: link, fromCol: col, toCol: col });
  }

  return segments;
}

export function activeLinkColumns(
  segments: LinkRunSegment[],
  activeTargets: readonly string[],
): ReadonlySet<number> {
  const cols = new Set<number>();

  for (const segment of segments) {
    if (!activeTargets.includes(segment.target)) continue;

    for (let col = segment.fromCol; col <= segment.toCol; col += 1) {
      cols.add(col);
    }
  }

  return cols;
}

export interface LinkBrowser {
  assign: (route: string) => void;
  openExternal: (url: string) => void;
}
