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
      "move left one character",
      "move down one screen line",
      "move up one screen line",
      "move right one character",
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
      "to the start of the screen line",
      "to the first non-blank character of the line",
      "to the end of the screen line",
      "to the first line",
      "to the last line",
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
    keys: ["t", "?", "Esc"],
    descriptions: [
      "toggle the light and dark theme",
      "toggle the help dialog",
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
  expect(await dialog.locator("[data-help-heading]").textContent()).toBe(
    "Keymaps",
  );
  expect(await dialog.locator("[data-help-intro]").textContent()).toBe(
    "This site is navigated with vim normal-mode keybindings - or a mouse if you prefer!",
  );
  expect(
    await dialog.evaluate((el) => ({
      fontSize: getComputedStyle(el).fontSize,
      padding: getComputedStyle(el).padding,
    })),
  ).toEqual({ fontSize: "24px", padding: "32px 40px" });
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

test("? toggles the help dialog and Esc closes it (§16.1)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("j");
  await page.keyboard.press("l");
  await page.keyboard.press("g");

  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(true);

  await page.keyboard.press("?");
  await expect(dialog).toBeHidden();

  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("q does not close the help dialog", async ({ page }) => {
  await boot(page);
  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("q");
  await expect(dialog).toBeVisible();
});

test("a stale close event does not close a reopened help dialog (§16.1)", async ({
  page,
}) => {
  await boot(page);
  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => {
    el.dispatchEvent(new Event("close"));
  });
  await expect(dialog).toBeVisible();
});

test("the help dialog shrinks to fit a small viewport without overflowing (§16.3)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 240 });
  await boot(page);
  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((el) => ({
      fontSize: getComputedStyle(el).fontSize,
      padding: getComputedStyle(el).padding,
      overflowsX: el.scrollWidth > el.clientWidth,
    })),
  ).toEqual({ fontSize: "16px", padding: "20px 16px", overflowsX: false });

  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(240);
});
