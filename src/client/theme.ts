export type Theme = "dark" | "light";

const THEME_STORAGE_KEY = "theme";

export function toggleTheme({
  root,
  storage,
}: {
  root: {
    getAttribute(name: string): string | null;
    setAttribute(name: string, value: string): void;
  };
  storage: { setItem(key: string, value: string): void };
}): Theme {
  const current: Theme =
    root.getAttribute("data-theme") === "light" ? "light" : "dark";
  const next: Theme = current === "dark" ? "light" : "dark";

  root.setAttribute("data-theme", next);
  storage.setItem(THEME_STORAGE_KEY, next);

  return next;
}
