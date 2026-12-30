import {
  MD_ORIGIN,
  type MdCursor,
  type MdPosition,
} from "#src/client/cursor.ts";
import { mdCursorSchema, viewportTopSchema } from "#src/shared/schema.ts";
import { tryCatch } from "#src/shared/utils.ts";

const CURSOR_STORAGE_KEY = "cursor";
const VIEWPORT_TOP_STORAGE_KEY = "top";

export function storeMdCursor(options: {
  storage: { setItem(key: string, value: string): void };
  mdCursor: MdCursor;
}): void {
  options.storage.setItem(CURSOR_STORAGE_KEY, JSON.stringify(options.mdCursor));
}

export function loadMdCursor(options: {
  storage: { getItem(key: string): string | null };
}): MdCursor {
  const stored = options.storage.getItem(CURSOR_STORAGE_KEY);
  if (stored === null) return MD_ORIGIN;

  const parsed = tryCatch((): unknown => JSON.parse(stored));
  if (!parsed.ok) return MD_ORIGIN;

  const result = mdCursorSchema.safeParse(parsed.value);

  return result.success ? result.data : MD_ORIGIN;
}

export function storeViewportTop(options: {
  storage: { setItem(key: string, value: string): void };
  route: string;
  top: MdPosition;
}): void {
  options.storage.setItem(
    VIEWPORT_TOP_STORAGE_KEY,
    JSON.stringify({
      route: options.route,
      mdRow: options.top.mdRow,
      mdCol: options.top.mdCol,
    }),
  );
}

export function loadViewportTop(options: {
  storage: { getItem(key: string): string | null };
  route: string;
}): MdPosition | null {
  const stored = options.storage.getItem(VIEWPORT_TOP_STORAGE_KEY);
  if (stored === null) return null;

  const parsed = tryCatch((): unknown => JSON.parse(stored));
  if (!parsed.ok) return null;

  const result = viewportTopSchema.safeParse(parsed.value);
  if (!result.success) return null;
  if (result.data.route !== options.route) return null;

  return { mdRow: result.data.mdRow, mdCol: result.data.mdCol };
}
