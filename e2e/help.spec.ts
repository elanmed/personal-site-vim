import { expect, test, type Locator } from "@playwright/test";
import { boot } from "#e2e/helpers.ts";

async function expectGroup(
  dialog: Locator,
  expected: { group: string; keys: string[]; descriptions: string[] },
) {
  const section = dialog.locator(`[data-help-group="${expected.group}"]`);
  await expect(section).toHaveCount(1);
  expect(await section.locator("[data-help-keys]").allTextContents()).toEqual(
    expected.keys,
  );
  expect(
    await section.locator("[data-help-description]").allTextContents(),
  ).toEqual(expected.descriptions);
}

async function dialogColors(dialog: Locator) {
  return dialog.evaluate((el) => ({
    background: getComputedStyle(el).backgroundColor,
    color: getComputedStyle(el).color,
  }));
}

test("the help dialog is a modal dialog rendering every binding from the keymap table grouped (§16.2, §16.3)", async ({
  page,
}) => {
  await boot(page);
  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(true);

  expect(
    await dialog
      .locator("[data-help-group]")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-help-group")),
      ),
  ).toEqual(["move", "word", "line", "scroll", "links", "app"]);

  await expectGroup(dialog, {
    group: "move",
    keys: ["h", "j", "k", "l"],
    descriptions: [
      "move left one cell",
      "move down one ScreenRow",
      "move up one ScreenRow",
      "move right one cell",
    ],
  });
  await expectGroup(dialog, {
    group: "word",
    keys: ["w", "b", "e"],
    descriptions: [
      "to the start of the next word",
      "to the start of the previous word",
      "to the end of the word",
    ],
  });
  await expectGroup(dialog, {
    group: "line",
    keys: ["0", "^", "$", "gg", "G"],
    descriptions: [
      "to the first cell of the ScreenRow",
      "to the first non-blank cell of the MdRow",
      "to the last cell of the ScreenRow",
      "to the first MdRow",
      "to the last MdRow",
    ],
  });
  await expectGroup(dialog, {
    group: "scroll",
    keys: ["Ctrl-D", "Ctrl-U"],
    descriptions: ["move half a page down", "move half a page up"],
  });
  await expectGroup(dialog, {
    group: "links",
    keys: ["gf"],
    descriptions: ["follow the link under the cursor"],
  });
  await expectGroup(dialog, {
    group: "app",
    keys: ["t", "?", "q/Esc"],
    descriptions: [
      "toggle the light and dark theme",
      "open the help dialog",
      "close the help dialog",
    ],
  });
});

test("the help dialog lays its rows out in two text columns styled from the root palette variables (§16.3)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page);
  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  expect(await dialogColors(dialog)).toEqual({
    background: "rgb(29, 31, 33)",
    color: "rgb(197, 200, 198)",
  });

  const keyXs = await dialog
    .locator('[data-help-group="move"] [data-help-keys]')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
  const descriptionXs = await dialog
    .locator('[data-help-group="move"] [data-help-description]')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));

  expect(new Set(keyXs.map((x) => Math.round(x))).size).toBe(1);
  expect(new Set(descriptionXs.map((x) => Math.round(x))).size).toBe(1);
  expect(descriptionXs.every((x) => x > Math.max(...keyXs))).toBe(true);

  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "light");
  });
  expect(await dialogColors(dialog)).toEqual({
    background: "rgb(255, 255, 255)",
    color: "rgb(55, 59, 65)",
  });
});

test("? opens the help dialog at any time (§16.1)", async ({ page }) => {
  await boot(page);

  await page.keyboard.press("j");
  await page.keyboard.press("l");
  await page.keyboard.press("g");

  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();
});
