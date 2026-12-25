import { expect, test } from "@playwright/test";

test("the served page boots to its readiness marker (§19.3)", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.locator("[data-app-ready]")).toBeVisible();
  await expect(page.locator("#root")).not.toBeEmpty();
});
