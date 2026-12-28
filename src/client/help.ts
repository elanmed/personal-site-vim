import { isCoarsePointer } from "#src/client/pointer.ts";

const HELP_SEEN_STORAGE_KEY = "helpSeen";
const HOMEPAGE_ROUTE = "/";

interface HelpStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function storeHelpSeen(options: { storage: HelpStorage }): void {
  if (loadHelpSeen(options)) return;
  options.storage.setItem(HELP_SEEN_STORAGE_KEY, "true");
}

export function loadHelpSeen(options: { storage: HelpStorage }): boolean {
  return options.storage.getItem(HELP_SEEN_STORAGE_KEY) === "true";
}

function isHomepage(route: string): boolean {
  return route === HOMEPAGE_ROUTE;
}

export function storeKeymapsSeenOnHomepage(options: {
  storage: HelpStorage;
  route: string;
}): void {
  if (!isHomepage(options.route)) return;
  storeHelpSeen({ storage: options.storage });
}

export function shouldAutoOpenHelp(options: {
  storage: HelpStorage;
  matchMedia: (query: string) => { matches: boolean };
  route: string;
}): boolean {
  if (isHomepage(options.route)) return false;
  if (isCoarsePointer({ matchMedia: options.matchMedia })) return false;
  return !loadHelpSeen({ storage: options.storage });
}
