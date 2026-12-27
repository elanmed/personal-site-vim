import type { MdCursor } from "#src/client/cursor.ts";
import type { MdRow } from "#src/shared/types.ts";

export function linkAt(
  mdRows: MdRow[],
  options: { mdCursor: MdCursor },
): string | undefined {
  const row = mdRows[options.mdCursor.mdRow];
  if (row === undefined) return undefined;

  return row[options.mdCursor.mdCol]?.link;
}

export interface LinkBrowser {
  assign: (route: string) => void;
  openExternal: (url: string) => void;
}
