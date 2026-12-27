import { expect, type Page } from "@playwright/test";

interface WindowSize {
  width: number;
  height: number;
}

export const NARROW_WINDOW: WindowSize = { width: 360, height: 240 };
export const WIDE_WINDOW: WindowSize = { width: 720, height: 480 };

interface StoredSeed {
  theme?: string;
  helpSeen?: boolean;
}

interface StoredSnapshot {
  theme: string | null;
  helpSeen: string | null;
  cursor: string | null;
}

interface BootOptions {
  path?: string;
  viewport?: WindowSize;
  colorScheme?: "light" | "dark";
  stored?: StoredSeed;
}

export interface CursorPosition {
  screenRow: number;
  screenCol: number;
  ch: string;
}

async function seedStoredState(page: Page, stored: StoredSeed) {
  const entries: [string, string][] = [];
  if (stored.helpSeen !== false) entries.push(["helpSeen", "true"]);
  if (stored.theme !== undefined) entries.push(["theme", stored.theme]);

  await page.addInitScript((pairs) => {
    for (const [key, value] of pairs) {
      localStorage.setItem(key, value);
    }
  }, entries);
}

async function expectGridReady(page: Page) {
  await expect(page.locator("[data-app-ready]")).toBeVisible();
  await expect(
    page.locator("[data-grid-scroll] [data-row]").first(),
  ).toBeVisible();
}

export async function boot(page: Page, options: BootOptions = {}) {
  if (options.colorScheme !== undefined) {
    await page.emulateMedia({ colorScheme: options.colorScheme });
  }
  if (options.viewport !== undefined) {
    await page.setViewportSize(options.viewport);
  }
  await seedStoredState(page, options.stored ?? {});

  await page.goto(options.path ?? "/");
  await expectGridReady(page);
}

export async function reload(page: Page) {
  await page.reload();
  await expectGridReady(page);
}

export async function storedState(page: Page): Promise<StoredSnapshot> {
  return page.evaluate(() => ({
    theme: localStorage.getItem("theme"),
    helpSeen: localStorage.getItem("helpSeen"),
    cursor: localStorage.getItem("cursor"),
  }));
}

export async function expectStatus(page: Page, expected: string) {
  await expect
    .poll(async () => page.locator("[data-status]").textContent())
    .toBe(expected);
}

export async function cursorPosition(page: Page): Promise<CursorPosition> {
  return page.locator("[data-grid]").evaluate((el) => {
    const screenRow = el.getAttribute("data-cursor-row");
    const screenCol = el.getAttribute("data-cursor-col");
    const ch = el.getAttribute("data-cursor-ch");
    if (screenRow === null || screenCol === null || ch === null) {
      throw new Error("the grid does not state the Cursor's position");
    }

    return { screenRow: Number(screenRow), screenCol: Number(screenCol), ch };
  });
}

export async function expectCursor(
  page: Page,
  expected: CursorPosition,
): Promise<void> {
  await expect.poll(() => cursorPosition(page)).toEqual(expected);
}
