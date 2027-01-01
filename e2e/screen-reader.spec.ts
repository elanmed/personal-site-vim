import { expect, test, type Page } from "@playwright/test";
import {
  boot,
  cursorPosition,
  expectCursor,
  expectStatus,
} from "#e2e/helpers.ts";

test("assistive technology gets the page as a main landmark with its heading and real links", async ({
  page,
}) => {
  await boot(page);

  const main = page.getByRole("main");

  await expect(main).toHaveCount(1);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Hey there");
  await expect(main).toContainText(
    "I'm Elan Medoff, a software engineer specializing in web and fullstack development.",
  );
  await expect(main.getByRole("link", { name: "elanmed.dev" })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(main.getByRole("link", { name: "blog" })).toHaveAttribute(
    "href",
    "/blog",
  );
});

test("the screen-reader document is clipped out of sight", async ({ page }) => {
  await boot(page);

  const clipped = await page.getByRole("main").evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);

    return {
      width: rect.width,
      height: rect.height,
      overflow: style.overflow,
      clipPath: style.clipPath,
      whiteSpace: style.whiteSpace,
    };
  });

  expect(clipped).toEqual({
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "normal",
  });
});

test.describe("with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false });

  test("an unknown path says not found", async ({ page }) => {
    await page.goto("/nope");

    await expect(page.locator("main")).toHaveText("not found");
  });

  test("the screen-reader document is the page, in sight", async ({ page }) => {
    await page.goto("/");

    const main = page.getByRole("main");

    await expect(main.getByRole("heading", { level: 1 })).toHaveText(
      "Hey there",
    );

    const shown = await main.evaluate((el) => {
      const rect = el.getBoundingClientRect();

      return {
        width: rect.width,
        clipPath: getComputedStyle(el).clipPath,
        position: getComputedStyle(el).position,
      };
    });

    expect(shown.clipPath).toBe("none");
    expect(shown.position).toBe("static");
    expect(shown.width).toBeGreaterThan(100);
  });
});

test("the grid is aria-hidden, so no grid text reaches the accessibility tree", async ({
  page,
}) => {
  await boot(page);

  await expect(page.locator("[data-grid]")).toHaveAttribute(
    "aria-hidden",
    "true",
  );

  const tree = await page.locator("body").ariaSnapshot();

  expect(tree).toContain('heading "Hey there" [level=1]');
  expect(tree).not.toContain("NORMAL");
  expect(tree).not.toContain("[elanmed.dev](");
});

// focus-on-mount puts focus in the grid container, which is tabIndex -1 and so
// out of the tab order: the first Tab leaves the document and the second
// re-enters at the main's first link, which precedes #root
async function tabOutOfGrid(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
}

test("vim keys stop acting on the grid once focus leaves it for a link in the main", async ({
  page,
  context,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectStatus(page, "/links  7:1   NORMAL");
  const before = await cursorPosition(page);

  await tabOutOfGrid(page);
  await expect(
    page.getByRole("main").getByRole("link", { name: "elanmed.dev" }),
  ).toBeFocused();

  await page.keyboard.press("j");
  await expectCursor(page, before);

  await page.keyboard.press("g");
  await page.keyboard.press("f");
  expect(new URL(page.url()).pathname).toBe("/links");
  expect(context.pages().length).toBe(1);
});

test("keys act on the grid again once focus is back in it", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  const before = await cursorPosition(page);

  await tabOutOfGrid(page);
  await page.keyboard.press("j");
  await expectCursor(page, before);

  await page.locator("[data-status]").click();
  await page.keyboard.press("j");
  await expect.poll(() => cursorPosition(page)).not.toEqual(before);
});
