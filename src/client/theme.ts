import type { z } from "zod";
import { themeSchema } from "#src/shared/schema.ts";

export type Theme = z.infer<typeof themeSchema>;

export interface ThemeMemory {
  loadTheme(): Theme | null;
  rememberTheme(options: { theme: Theme }): void;
}

interface ThemeRoot {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

function rootTheme(root: ThemeRoot): Theme {
  if (root.getAttribute("data-theme") === "light") return "light";

  return "dark";
}

export function toggleTheme({
  root,
  themeMemory,
}: {
  root: ThemeRoot;
  themeMemory: ThemeMemory;
}): Theme {
  const current: Theme = themeMemory.loadTheme() ?? rootTheme(root);
  const next: Theme = current === "dark" ? "light" : "dark";

  root.setAttribute("data-theme", next);
  themeMemory.rememberTheme({ theme: next });

  return next;
}
