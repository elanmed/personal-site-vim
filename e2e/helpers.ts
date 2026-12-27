import { expect, type Page } from "@playwright/test";

interface BootOptions {
  path: string;
  helpSeen?: boolean;
}

export interface CursorPosition {
  screenRow: number;
  screenCol: number;
  ch: string;
}

export async function boot(page: Page, options: BootOptions = { path: "/" }) {
  if (options.helpSeen !== false) {
    await page.addInitScript(() => {
      localStorage.setItem("helpSeen", "true");
    });
  }

  await page.goto(options.path);
  await expect(page.locator("[data-app-ready]")).toBeVisible();
}

export async function reload(page: Page) {
  await page.reload();
  await expect(page.locator("[data-app-ready]")).toBeVisible();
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
