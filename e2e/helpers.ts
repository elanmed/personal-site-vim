import { expect, type Page } from "@playwright/test";

interface BootOptions {
  path: string;
  helpSeen?: boolean;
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
