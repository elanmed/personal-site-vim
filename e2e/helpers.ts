import { expect, type Page } from "@playwright/test";

interface WindowSize {
  width: number;
  height: number;
}

export const NARROW_WINDOW: WindowSize = { width: 360, height: 240 };
export const WIDE_WINDOW: WindowSize = { width: 720, height: 480 };
export const TALL_NARROW_WINDOW: WindowSize = { width: 360, height: 480 };
export const TALL_WIDE_WINDOW: WindowSize = { width: 1280, height: 1200 };

interface StoredSeed {
  theme?: string;
  noticeSeen?: boolean;
  cursor?: string;
  top?: string;
}

interface StoredSnapshot {
  theme: string | null;
  noticeSeen: string | null;
  cursor: string | null;
  top: string | null;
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
  if (stored.noticeSeen !== false) entries.push(["noticeSeen", "true"]);
  if (stored.theme !== undefined) entries.push(["theme", stored.theme]);
  if (stored.cursor !== undefined) entries.push(["cursor", stored.cursor]);
  if (stored.top !== undefined) entries.push(["top", stored.top]);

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

export async function gotoRoute(page: Page, path: string) {
  await page.goto(path);
  await expectGridReady(page);
}

export async function boot(page: Page, options: BootOptions = {}) {
  if (options.colorScheme !== undefined) {
    await page.emulateMedia({ colorScheme: options.colorScheme });
  }
  if (options.viewport !== undefined) {
    await page.setViewportSize(options.viewport);
  }
  await seedStoredState(page, options.stored ?? {});

  await gotoRoute(page, options.path ?? "/");
}

export async function reload(page: Page) {
  await page.reload();
  await expectGridReady(page);
}

export async function pressGt(page: Page): Promise<void> {
  await page.keyboard.press("g");
  await page.keyboard.press("t");
}

interface GridKeyPress {
  key: string;
  ctrlKey?: boolean;
  repeat?: boolean;
  midScrollRows?: number;
}

// Dispatches a keydown on the grid container and says whether the grid
// swallowed the browser's own binding. With `midScrollRows` the grid scrolls
// first, so the key lands while that scroll is still in flight.
export async function pressGridKey(
  page: Page,
  press: GridKeyPress,
): Promise<boolean> {
  const offset =
    press.midScrollRows === undefined
      ? null
      : await pixelsForRows(page, press.midScrollRows);

  return page.evaluate(
    async ({ key, ctrlKey, repeat, offset }) => {
      const grid = document.querySelector("[data-grid]");
      if (grid === null) throw new Error("the grid has no container");

      const event = new KeyboardEvent("keydown", {
        key,
        ctrlKey,
        repeat,
        cancelable: true,
      });

      if (offset === null) {
        grid.dispatchEvent(event);

        return event.defaultPrevented;
      }

      const scroll = grid.querySelector("[data-grid-scroll]");
      if (scroll === null) {
        throw new Error("the grid has no scroll container");
      }

      const ended = new Promise<void>((resolve) => {
        scroll.addEventListener("scrollend", () => resolve(), { once: true });
      });

      scroll.scrollTop = offset;
      grid.dispatchEvent(event);
      await ended;

      return event.defaultPrevented;
    },
    {
      key: press.key,
      ctrlKey: press.ctrlKey === true,
      repeat: press.repeat === true,
      offset,
    },
  );
}

export async function storedState(page: Page): Promise<StoredSnapshot> {
  return page.evaluate(() => ({
    theme: localStorage.getItem("theme"),
    noticeSeen: localStorage.getItem("noticeSeen"),
    cursor: localStorage.getItem("cursor"),
    top: localStorage.getItem("top"),
  }));
}

export async function expectNoticeSeen(page: Page) {
  await expect
    .poll(async () => (await storedState(page)).noticeSeen)
    .toBe("true");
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
  const attributes = await page
    .locator("[data-grid-scroll]")
    .evaluate((el) => ({
      topRow: el.getAttribute("data-top-row"),
      visibleRows: el.getAttribute("data-visible-rows"),
      totalRows: el.getAttribute("data-total-rows"),
      cols: el.getAttribute("data-cols"),
    }));

  expect(attributes.topRow).not.toBeNull();
  expect(attributes.visibleRows).not.toBeNull();
  expect(attributes.totalRows).not.toBeNull();
  expect(attributes.cols).not.toBeNull();
  if (
    attributes.topRow === null ||
    attributes.visibleRows === null ||
    attributes.totalRows === null ||
    attributes.cols === null
  ) {
    return { topRow: 0, visibleRows: 0, totalRows: 0, cols: 0 };
  }

  return {
    topRow: Number(attributes.topRow),
    visibleRows: Number(attributes.visibleRows),
    totalRows: Number(attributes.totalRows),
    cols: Number(attributes.cols),
  };
}

export async function expectViewport(
  page: Page,
  expected: Partial<ViewportState>,
): Promise<void> {
  await expect.poll(() => viewport(page)).toMatchObject(expected);
}

export async function expectScrolled(page: Page): Promise<void> {
  await expect
    .poll(async () => (await viewport(page)).topRow)
    .toBeGreaterThan(0);
}

export async function rowCellTexts(
  page: Page,
  selector: string,
): Promise<string[]> {
  return page
    .locator(selector)
    .evaluateAll((els) =>
      els.map((el) =>
        Array.from(
          el.querySelectorAll("span[data-group]"),
          (cell) => cell.textContent,
        ).join(""),
      ),
    );
}

export async function rowHeight(page: Page): Promise<number> {
  const box = await page.locator("[data-row]").first().boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return 0;
  return box.height;
}

export async function pixelsForRows(page: Page, rows: number): Promise<number> {
  return (await rowHeight(page)) * rows;
}

export async function wheelRows(page: Page, rows: number): Promise<void> {
  const offset = await pixelsForRows(page, rows);

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, offset);
}

export async function recordGridMutations(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scroll = document.querySelector("[data-grid-scroll]");
    if (scroll === null) throw new Error("the grid has no scroll container");

    let count = 0;
    document.documentElement.dataset["gridMutations"] = "0";
    new MutationObserver((records) => {
      count += records.length;
      document.documentElement.dataset["gridMutations"] = String(count);
    }).observe(scroll, { attributes: true, childList: true, subtree: true });
  });
}

export async function gridMutationCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const raw = document.documentElement.dataset["gridMutations"];
    if (raw === undefined) throw new Error("no mutation probe is recording");

    return Number(raw);
  });
}
