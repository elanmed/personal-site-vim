import { expect, test } from "@playwright/test";
import {
  boot,
  gridMutationCount,
  pressGt,
  recordGridMutations,
  reload,
  storedState,
} from "#e2e/helpers.ts";

test("first visit follows prefers-color-scheme light (§15.4)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "light" });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(245, 245, 245)");
  expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe(
    "rgb(55, 59, 65)",
  );
});

test("first visit defaults to dark when the system does not prefer light (§15.4)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(29, 31, 33)");
});

test("an invalid stored theme falls back to the system preference (§15.4)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "light", stored: { theme: "sepia" } });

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

test("gt toggles the theme and persists across reloads (§15.3–15.4)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "light" });

  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await storedState(page)).theme).toBe("dark");
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(29, 31, 33)");

  await reload(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await storedState(page)).theme).toBe("dark");

  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await storedState(page)).theme).toBe("light");
});

test("t alone leaves the theme alone (§15.3)", async ({ page }) => {
  await boot(page, { colorScheme: "light" });

  await page.keyboard.press("t");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await storedState(page)).theme).toBeNull();
});

test("a count before gt is dropped and the toggle still runs (§12.2, §15.3)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "light" });

  await page.keyboard.press("3");
  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await storedState(page)).theme).toBe("dark");
});

test("a modified gt does not toggle the theme (§15.3)", async ({ page }) => {
  await boot(page, { colorScheme: "light" });

  await page.keyboard.down("Control");
  await pressGt(page);
  await page.keyboard.up("Control");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect((await storedState(page)).theme).toBeNull();
});

test("a repeated gt toggles the theme only once (§15.3)", async ({ page }) => {
  await boot(page, { colorScheme: "light" });

  await page.evaluate(() => {
    for (const event of [
      { key: "g" },
      { key: "t" },
      { key: "t", repeat: true },
    ]) {
      window.dispatchEvent(new KeyboardEvent("keydown", event));
    }
  });

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await storedState(page)).theme).toBe("dark");
});

test("gt triggers no grid re-render (§15.3)", async ({ page }) => {
  await boot(page, { colorScheme: "light" });
  await recordGridMutations(page);

  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await gridMutationCount(page)).toBe(0);
});
