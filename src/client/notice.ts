import type { Visitor } from "#src/client/visitor.ts";

const HOMEPAGE_ROUTE = "/";

export const NOTICE_SENTENCE =
  "This site is navigated with vim normal-mode keybindings - or a mouse if you prefer!";
export const NOTICE_DURATION_MS = 8000;

export interface NoticeShowOptions {
  visitor: Visitor;
  route: string;
}

function isHomepage(route: string): boolean {
  return route === HOMEPAGE_ROUTE;
}

export function storeNoticeSeenOnHomepage(options: {
  visitor: Visitor;
  route: string;
}): void {
  if (!isHomepage(options.route)) return;

  options.visitor.markNoticeSeen();
}

export function shouldShowNotice(options: NoticeShowOptions): boolean {
  if (isHomepage(options.route)) return false;
  if (!options.visitor.isKeyDriven()) return false;

  return !options.visitor.hasSeenNotice();
}
