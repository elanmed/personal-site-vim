import { isCoarsePointer } from "#src/client/pointer.ts";

const NOTICE_SEEN_STORAGE_KEY = "noticeSeen";
const HOMEPAGE_ROUTE = "/";

export const NOTICE_SENTENCE =
  "This site is navigated with vim normal-mode keybindings - or a mouse if you prefer!";
export const NOTICE_DURATION_MS = 8000;

export interface NoticeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface NoticeShowOptions {
  storage: NoticeStorage;
  matchMedia: (query: string) => { matches: boolean };
  route: string;
}

export function storeNoticeSeen(options: { storage: NoticeStorage }): void {
  if (loadNoticeSeen(options)) return;
  options.storage.setItem(NOTICE_SEEN_STORAGE_KEY, "true");
}

export function loadNoticeSeen(options: { storage: NoticeStorage }): boolean {
  return options.storage.getItem(NOTICE_SEEN_STORAGE_KEY) === "true";
}

function isHomepage(route: string): boolean {
  return route === HOMEPAGE_ROUTE;
}

export function storeNoticeSeenOnHomepage(options: {
  storage: NoticeStorage;
  route: string;
}): void {
  if (!isHomepage(options.route)) return;
  storeNoticeSeen({ storage: options.storage });
}

export function shouldShowNotice(options: NoticeShowOptions): boolean {
  if (isHomepage(options.route)) return false;
  if (isCoarsePointer({ matchMedia: options.matchMedia })) return false;
  return !loadNoticeSeen({ storage: options.storage });
}
