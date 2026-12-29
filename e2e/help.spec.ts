import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  boot,
  expectHelpSeen,
  expectScrolled,
  expectStatus,
  NARROW_WINDOW,
  pressGt,
  reload,
  storedState,
  viewport,
} from "#e2e/helpers.ts";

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
  ).toEqual(["app", "move", "word", "line", "scroll", "links", "find"]);
  expect(await dialog.locator("h2").allTextContents()).toEqual([
    "App",
    "Move",
    "Word",
    "Line",
    "Scroll",
    "Links",
    "Find",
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
    keys: [
      "h/ArrowLeft",
      "j/gj/ArrowDown",
      "k/gk/ArrowUp",
      "l/ArrowRight",
      "{",
      "}",
      "(",
      ")",
      "+/Enter",
      "-",
      "H",
      "M",
      "L",
    ],
    descriptions: [
      "move left one character",
      "move down one screen line",
      "move up one screen line",
      "move right one character",
      "to the blank line above the paragraph",
      "to the blank line closing the paragraph",
      "to the start of the current sentence",
      "to the start of the next sentence",
      "to the first non-blank character of the next line",
      "to the first non-blank character of the previous line",
      "to the top visible screen line",
      "to the middle visible screen line",
      "to the bottom visible screen line",
    ],
  });
  await expectGroup(dialog, {
    group: "word",
    keys: ["w", "b", "e", "ge", "W", "B", "E", "gE"],
    descriptions: [
      "to the start of the next word",
      "to the start of the previous word",
      "to the end of the word",
      "to the end of the previous word",
      "to the start of the next WORD",
      "to the start of the previous WORD",
      "to the end of the WORD",
      "to the end of the previous WORD",
    ],
  });
  await expectGroup(dialog, {
    group: "line",
    keys: ["0/g0", "^", "$/g$", "gg", "G", "g_", "[count]"],
    descriptions: [
      "to the start of the screen line",
      "to the first non-blank character of the line",
      "to the end of the screen line",
      "to the first line",
      "to the last line",
      "to the last non-blank character of the line",
      "repeat a motion; [count]gg and [count]G go to line [count]",
    ],
  });
  await expectGroup(dialog, {
    group: "scroll",
    keys: [
      "Ctrl-D",
      "Ctrl-U",
      "Ctrl-F/Space",
      "Ctrl-B/Backspace",
      "zt",
      "zz",
      "zb",
      "z<CR>",
      "z.",
      "z-",
    ],
    descriptions: [
      "scroll half a screen down",
      "scroll half a screen up",
      "scroll a full screen down",
      "scroll a full screen up",
      "scroll the cursor's screen line to the top",
      "scroll the cursor's screen line to the middle",
      "scroll the cursor's screen line to the bottom",
      "scroll the cursor's screen line to the top, first non-blank",
      "scroll the cursor's screen line to the middle, first non-blank",
      "scroll the cursor's screen line to the bottom, first non-blank",
    ],
  });
  await expectGroup(dialog, {
    group: "links",
    keys: ["gf"],
    descriptions: ["follow the link under the cursor"],
  });
  await expectGroup(dialog, {
    group: "find",
    keys: ["f", "t", "F", "T", ";", ","],
    descriptions: [
      "to the next matching character on the line",
      "to just before the next matching character on the line",
      "to the previous matching character on the line",
      "to just after the previous matching character on the line",
      "repeat the last find",
      "repeat the last find in the opposite direction",
    ],
  });
  await expectGroup(dialog, {
    group: "app",
    keys: ["Esc", "gt", "?"],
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
  await boot(page, { colorScheme: "dark" });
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
    background: "rgb(245, 245, 245)",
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
  await boot(page, { path: "/long", colorScheme: "dark" });
  await page.keyboard.press("l");
  const dialog = await openHelp(page);

  await page.keyboard.press("j");
  await page.keyboard.press("w");
  await page.keyboard.press("$");
  await page.keyboard.press("Control+d");
  await pressGt(page);
  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, 400);

  await expect(dialog).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await storedState(page)).theme).toBeNull();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expectStatus(page, "/long    1:2    NORMAL");
  expect((await viewport(page)).topRow).toBe(0);
});

test("a viewport change while the help dialog is open defers the cursor scroll until close (§16.4)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("G");
  await expectScrolled(page);
  const before = await viewport(page);

  const dialog = await openHelp(page);
  await page.setViewportSize({ width: 1280, height: 240 });
  await expect
    .poll(async () => (await viewport(page)).visibleRows)
    .toBeLessThan(before.visibleRows);
  expect((await viewport(page)).topRow).toBe(before.topRow);
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () => (await viewport(page)).topRow)
    .toBeGreaterThan(before.topRow);
});

test("every key other than the close keys is ignored while the help dialog is open (§16.5)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });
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
    "F",
    "T",
    ";",
    ",",
    "{",
    "}",
    "(",
    ")",
    "+",
    "-",
    "Enter",
    "0",
    "$",
    "Control+d",
    "Control+f",
    "Control+b",
    "Space",
    "Backspace",
    "z",
  ]) {
    await page.keyboard.press(key);
  }

  await expect(dialog).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect((await storedState(page)).theme).toBeNull();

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
  await expect(page.locator("[data-status]")).toHaveText("/   2:1    NORMALg");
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
  await boot(page, { viewport: NARROW_WINDOW });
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

test("the help dialog opens on a first visit to another route and records the visit when it is first closed (§16.1)", async ({
  page,
}) => {
  await boot(page, { path: "/long", stored: { helpSeen: false } });
  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeVisible();
  expect((await storedState(page)).helpSeen).toBeNull();

  await reload(page);
  await expect(dialog).toBeVisible();
  expect((await storedState(page)).helpSeen).toBeNull();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect((await storedState(page)).helpSeen).toBe("true");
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

test.describe("on a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("the help dialog never opens: no first-visit auto-open and ? is inert (§12.4, §16.1)", async ({
    page,
  }) => {
    await boot(page, { path: "/long", stored: { helpSeen: false } });
    const dialog = page.locator("dialog[data-help]");
    await expect(dialog).toBeHidden();
    expect((await storedState(page)).helpSeen).toBeNull();

    await page.keyboard.press("?");
    await expect(dialog).toBeHidden();
    expect((await storedState(page)).helpSeen).toBeNull();
  });

  test("a fresh visit to / records the keymaps as seen and still never opens the dialog (§12.4, §16.1)", async ({
    page,
  }) => {
    await boot(page, { stored: { helpSeen: false } });
    await expect(page.locator("dialog[data-help]")).toBeHidden();
    await expectHelpSeen(page);
  });
});
