import type { z } from "zod";
import {
  clampMdCursor,
  MD_ORIGIN,
  type MdCursor,
  type MdPosition,
} from "#src/client/cursor.ts";
import {
  createCoarsePointerStore,
  type MediaQueryListLike,
} from "#src/client/pointer.ts";
import type { Theme } from "#src/client/theme.ts";
import {
  mdCursorSchema,
  themeSchema,
  viewportTopSchema,
} from "#src/shared/schema.ts";
import type { MdRow } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";

export type { MediaQueryListLike } from "#src/client/pointer.ts";

const CURSOR_STORAGE_KEY = "cursor";
const VIEWPORT_TOP_STORAGE_KEY = "top";
const THEME_STORAGE_KEY = "theme";
const NOTICE_SEEN_STORAGE_KEY = "noticeSeen";

interface ReadJsonOptions<T> {
  key: string;
  schema: z.ZodType<T>;
}

export interface VisitorStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface VisitorSnapshot {
  keyDriven: boolean;
}

export interface Visitor {
  getSnapshot: () => VisitorSnapshot;
  isKeyDriven: () => boolean;
  subscribe: (onChange: () => void) => () => void;
  loadCursor: (options: { mdRows: MdRow[] }) => MdCursor | null;
  rememberCursor: (options: { mdCursor: MdCursor }) => void;
  loadTop: (options: { route: string }) => MdPosition | null;
  rememberTop: (options: { route: string; top: MdPosition }) => void;
  loadTheme: () => Theme | null;
  rememberTheme: (options: { theme: Theme }) => void;
  hasSeenNotice: () => boolean;
  markNoticeSeen: () => void;
}

export function createVisitor(options: {
  storage: VisitorStorage;
  matchMedia: (query: string) => MediaQueryListLike;
}): Visitor {
  const { storage, matchMedia } = options;
  const coarsePointer = createCoarsePointerStore({ matchMedia });
  let snapshot: VisitorSnapshot = { keyDriven: !coarsePointer.getSnapshot() };

  const getSnapshot = (): VisitorSnapshot => {
    const keyDriven = !coarsePointer.getSnapshot();
    if (keyDriven !== snapshot.keyDriven) snapshot = { keyDriven };

    return snapshot;
  };

  const isKeyDriven = (): boolean => getSnapshot().keyDriven;

  const readJson = <T>(options: ReadJsonOptions<T>): T | null => {
    const stored = storage.getItem(options.key);
    if (stored === null) return null;

    const parsed = tryCatch((): unknown => JSON.parse(stored));
    if (!parsed.ok) return null;

    const result = options.schema.safeParse(parsed.value);
    if (!result.success) return null;

    return result.data;
  };

  const readCursor = (): MdCursor =>
    readJson({ key: CURSOR_STORAGE_KEY, schema: mdCursorSchema }) ?? MD_ORIGIN;

  const readTop = (route: string): MdPosition | null => {
    const top = readJson({
      key: VIEWPORT_TOP_STORAGE_KEY,
      schema: viewportTopSchema,
    });
    if (top === null) return null;
    if (top.route !== route) return null;

    return { mdRow: top.mdRow, mdCol: top.mdCol };
  };

  const readTheme = (): Theme | null => {
    const stored = storage.getItem(THEME_STORAGE_KEY);
    if (stored === null) return null;

    const result = themeSchema.safeParse(stored);
    if (!result.success) return null;

    return result.data;
  };

  const noticeSeen = (): boolean =>
    storage.getItem(NOTICE_SEEN_STORAGE_KEY) === "true";

  return {
    subscribe: coarsePointer.subscribe,
    getSnapshot,
    isKeyDriven,
    loadCursor: ({ mdRows }) => {
      // The coarse-pointer policy: a visitor who is not key-driven has no
      // restored MdCursor and no restored top.
      if (!isKeyDriven()) return null;

      return clampMdCursor(mdRows, { mdCursor: readCursor() });
    },
    rememberCursor: ({ mdCursor }) => {
      storage.setItem(CURSOR_STORAGE_KEY, JSON.stringify(mdCursor));
    },
    loadTop: ({ route }) => {
      if (!isKeyDriven()) return null;

      return readTop(route);
    },
    rememberTop: ({ route, top }) => {
      storage.setItem(
        VIEWPORT_TOP_STORAGE_KEY,
        JSON.stringify({ route, mdRow: top.mdRow, mdCol: top.mdCol }),
      );
    },
    loadTheme: readTheme,
    rememberTheme: ({ theme }) => {
      storage.setItem(THEME_STORAGE_KEY, theme);
    },
    hasSeenNotice: noticeSeen,
    markNoticeSeen: () => {
      if (noticeSeen()) return;

      storage.setItem(NOTICE_SEEN_STORAGE_KEY, "true");
    },
  };
}
