import { isCoarsePointer } from "#src/client/pointer.ts";

const HELP_SEEN_STORAGE_KEY = "helpSeen";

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
  if (isCoarsePointer({ matchMedia: options.matchMedia })) return false;
  return !loadHelpSeen({ storage: options.storage });
}
