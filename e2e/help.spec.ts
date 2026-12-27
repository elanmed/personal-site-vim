import { expect, test, type Locator, type Page } from "@playwright/test";
import { boot, expectStatus, reload } from "#e2e/helpers.ts";

async function openHelp(page: Page): Promise<Locator> {
  await page.keyboard.press("?");

  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  return dialog;
}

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
  ).toEqual(["app", "move", "word", "line", "scroll", "links"]);
  expect(await dialog.locator("h2").allTextContents()).toEqual([
    "App",
    "Move",
    "Word",
    "Line",
    "Scroll",
    "Links",
  ]);
  expect(
    await dialog
      .locator("h2")
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          fontWeight: style.fontWeight,
          textDecorationLine: style.textDecorationLine,
        };
      }),
  ).toEqual({ fontWeight: "700", textDecorationLine: "underline" });

  await expectGroup(dialog, {
    group: "move",
    keys: ["h/ArrowLeft", "j/ArrowDown", "k/ArrowUp", "l/ArrowRight"],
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
    descriptions: ["scroll half a screen down", "scroll half a screen up"],
  });
  await expectGroup(dialog, {
    group: "links",
    keys: ["gf"],
    descriptions: ["follow the link under the cursor"],
  });
  await expectGroup(dialog, {
    group: "app",
    keys: ["Esc", "t", "?"],
    descriptions: [
      "close the help dialog",
      "toggle the light and dark theme",
      "toggle the help dialog",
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

test("the help dialog closes on Esc and ? (§16.5)", async ({ page }) => {
  await boot(page);
  const dialog = await openHelp(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await openHelp(page);
  await page.keyboard.press("?");
  await expect(dialog).toBeHidden();
});

test("while the help dialog is open the grid is inert: no motions, theme toggle or scroll (§16.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page, { path: "/long" });
  await page.keyboard.press("l");
  const dialog = await openHelp(page);

  await page.keyboard.press("j");
  await page.keyboard.press("w");
  await page.keyboard.press("$");
  await page.keyboard.press("Control+d");
  await page.keyboard.press("t");
  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, 400);

  await expect(dialog).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expectStatus(page, "/long    1:2    NORMAL");
  expect(
    await page.locator("[data-grid-scroll]").evaluate((el) => el.scrollTop),
  ).toBe(0);
});

test("a viewport change while the help dialog is open defers the cursor scroll until close (§16.4)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const scroll = page.locator("[data-grid-scroll]");
  await page.keyboard.press("G");
  await expect
    .poll(async () => scroll.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  const before = await scroll.evaluate((el) => el.scrollTop);

  const dialog = await openHelp(page);
  await page.setViewportSize({ width: 1280, height: 240 });
  await expect
    .poll(async () => scroll.evaluate((el) => el.scrollTop))
    .toBe(before);
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () => scroll.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(before);
});

test("every key other than the close keys is ignored while the help dialog is open (§16.5)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page);
  const dialog = await openHelp(page);

  for (const key of [
    "q",
    "x",
    "j",
    "l",
    "w",
    "g",
    "f",
    "t",
    "0",
    "Control+d",
  ]) {
    await page.keyboard.press(key);
  }

  await expect(dialog).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expectStatus(page, "/   1:1    NORMAL");
});

test("a click on the backdrop closes the help dialog, a click inside does not (§16.5)", async ({
  page,
}) => {
  await boot(page);
  const dialog = await openHelp(page);

  await dialog.locator("[data-help-intro]").click();
  await expect(dialog).toBeVisible();

  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  expect(box.x).toBeGreaterThan(4);
  expect(box.y).toBeGreaterThan(4);

  await page.mouse.click(2, 2);
  await expect(dialog).toBeHidden();
});

test("closing the help dialog returns focus to the grid and clears any pending keys (§16.5)", async ({
  page,
}) => {
  await boot(page);
  await page.keyboard.press("j");
  const dialog = await openHelp(page);
  expect(
    await page.evaluate(() =>
      document
        .querySelector("dialog[data-help]")
        ?.contains(document.activeElement),
    ),
  ).toBe(true);

  await page.keyboard.press("g");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  expect(
    await page.evaluate(() =>
      document.activeElement?.hasAttribute("data-grid"),
    ),
  ).toBe(true);

  await page.keyboard.press("g");
  await expectStatus(page, "/   2:1    NORMAL");
  await page.keyboard.press("g");
  await expectStatus(page, "/   1:1    NORMAL");
});

test("a repeated ? does not close the help dialog (§16.5)", async ({
  page,
}) => {
  await boot(page);
  const dialog = await openHelp(page);

  await page.evaluate(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "?", repeat: true }),
    );
  });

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

test("the help dialog opens on a first visit and records the visit when it is first closed (§16.1)", async ({
  page,
}) => {
  await boot(page, { path: "/", helpSeen: false });
  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  expect(await storedHelpSeen(page)).toBeNull();

  await reload(page);
  await expect(dialog).toBeVisible();
  expect(await storedHelpSeen(page)).toBeNull();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await storedHelpSeen(page)).toBe("true");
  expect(
    await page.evaluate(() =>
      document.activeElement?.hasAttribute("data-grid"),
    ),
  ).toBe(true);

  await reload(page);
  await expect(dialog).toBeHidden();
  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();
});

async function storedHelpSeen(page: Page) {
  return page.evaluate(() => localStorage.getItem("helpSeen"));
}

test.describe("on a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("the help dialog does not open on a first visit but ? still opens it (§16.1)", async ({
    page,
  }) => {
    await boot(page, { path: "/", helpSeen: false });
    const dialog = page.locator("dialog[data-help]");
    await expect(dialog).toBeHidden();
    expect(await storedHelpSeen(page)).toBeNull();

    await page.keyboard.press("?");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await storedHelpSeen(page)).toBe("true");
  });
});
