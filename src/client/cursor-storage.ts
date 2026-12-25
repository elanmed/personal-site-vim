import { MD_ORIGIN, type MdCursor } from "#src/client/cursor.ts";
import { mdCursorSchema } from "#src/shared/schema.ts";
import { tryCatch } from "#src/shared/utils.ts";

const CURSOR_STORAGE_KEY = "cursor";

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
