import { expect, type Page } from "@playwright/test";

export async function boot(
  page: Page,
  options: { path: string } = { path: "/" },
) {
  await page.goto(options.path);
  await expect(page.locator("[data-app-ready]")).toBeVisible();
}

export async function expectStatus(page: Page, expected: string) {
  await expect
    .poll(async () => page.locator("[data-status]").textContent())
    .toBe(expected);
}
