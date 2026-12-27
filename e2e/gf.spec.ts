import { expect, test } from "@playwright/test";
import { boot, expectCursor, expectStatus } from "#e2e/helpers.ts";

test("gf follows an internal link in the same tab (§14.3)", async ({
  page,
  context,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await page.keyboard.press("l");
  await expectStatus(page, "/links  3:2   NORMAL");

  const navigated = page.waitForURL((url) => url.pathname === "/");
  await page.keyboard.press("g");
  await page.keyboard.press("f");
  await navigated;

  expect(new URL(page.url()).pathname).toBe("/");
  expect(context.pages().length).toBe(1);
});

test("gf opens an external link in a new tab without an opener and leaves the Cursor on the link Cell (§14.3)", async ({
  page,
  context,
}) => {
  await context.route("https://example.com/**", (route) =>
    route.fulfill({ body: "external" }),
  );
  await boot(page, { path: "/links" });
  await page.keyboard.press("G");
  await page.keyboard.press("$");
  await expectStatus(page, "/links  5:30  NORMAL");

  const popupPromise = page.waitForEvent("popup");
  await page.keyboard.press("g");
  await page.keyboard.press("f");
  const popup = await popupPromise;

  expect(popup.url()).toBe("https://example.com/");
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  expect(new URL(page.url()).pathname).toBe("/links");
  await expectCursor(page, { screenRow: 4, screenCol: 29, ch: ")" });
  expect(
    await page.locator("[data-grid-scroll]").evaluate((el) => el.scrollTop),
  ).toBe(0);
  await expectStatus(page, "/links  5:30  NORMAL");
});

test("gf on a Cell with no target shows no link under cursor (§14.4, §13.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await expectStatus(page, "/links  1:1   NORMAL");

  await page.keyboard.press("g");
  await page.keyboard.press("f");

  await expectStatus(page, "no link under cursor");
  expect(new URL(page.url()).pathname).toBe("/links");
});
