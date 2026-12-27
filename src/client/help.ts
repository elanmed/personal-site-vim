const HELP_SEEN_STORAGE_KEY = "helpSeen";
const COARSE_POINTER_QUERY = "(pointer: coarse)";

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

export function shouldAutoOpenHelp(options: {
  storage: HelpStorage;
  matchMedia: (query: string) => { matches: boolean };
}): boolean {
  if (options.matchMedia(COARSE_POINTER_QUERY).matches) return false;
  return !loadHelpSeen({ storage: options.storage });
}
