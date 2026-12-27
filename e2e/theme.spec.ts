import { expect, test } from "@playwright/test";
import { boot } from "#e2e/helpers.ts";

test("first visit follows prefers-color-scheme light (§15.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await boot(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(255, 255, 255)");
  expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe(
    "rgb(55, 59, 65)",
  );
});

test("first visit defaults to dark when the system does not prefer light (§15.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(29, 31, 33)");
});

test("an invalid stored theme falls back to the system preference (§15.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => {
    localStorage.setItem("theme", "sepia");
  });
  await boot(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the inline head script sets data-theme without the client bundle (§9, §15.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.route("**/assets/*.js", (route) => route.abort());
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("t toggles the theme and persists across reloads (§15.3–15.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await boot(page);

  await page.keyboard.press("t");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(29, 31, 33)");

  await page.reload();
  await expect(page.locator("[data-app-ready]")).toBeVisible();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");

  await page.keyboard.press("t");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
    "light",
  );
});

test("a modified t does not toggle the theme (§15.3)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await boot(page);

  await page.keyboard.press("Control+t");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
});

test("a repeated t toggles the theme only once (§15.3)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await boot(page);

  await page.evaluate(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "t", repeat: true }),
    );
  });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
});
