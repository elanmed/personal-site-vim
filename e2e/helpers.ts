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

export interface ViewportState {
  topRow: number;
  visibleRows: number;
  totalRows: number;
  cols: number;
}

export async function viewport(page: Page): Promise<ViewportState> {
  return page.locator("[data-grid-scroll]").evaluate((el) => {
    const topRow = el.getAttribute("data-top-row");
    const visibleRows = el.getAttribute("data-visible-rows");
    const totalRows = el.getAttribute("data-total-rows");
    const cols = el.getAttribute("data-cols");
    if (
      topRow === null ||
      visibleRows === null ||
      totalRows === null ||
      cols === null
    ) {
      throw new Error("the grid does not state its Viewport");
    }

    return {
      topRow: Number(topRow),
      visibleRows: Number(visibleRows),
      totalRows: Number(totalRows),
      cols: Number(cols),
    };
  });
}

export async function expectViewport(
  page: Page,
  expected: Partial<ViewportState>,
): Promise<void> {
  await expect.poll(() => viewport(page)).toMatchObject(expected);
}

export async function wheelRows(page: Page, rows: number): Promise<void> {
  const scroll = page.locator("[data-grid-scroll]");
  const box = await scroll.boundingBox();
  const rowBox = await page.locator("[data-row]").first().boundingBox();
  expect(box).not.toBeNull();
  expect(rowBox).not.toBeNull();
  if (box === null || rowBox === null) return;

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, rowBox.height * rows);
}
