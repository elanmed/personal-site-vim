import { expect, type Page } from "@playwright/test";

export async function boot(
  page: Page,
  options: { path: string } = { path: "/" },
) {
  await page.goto(options.path);
  await expect(page.locator("[data-app-ready]")).toBeVisible();
}
