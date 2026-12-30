import { expect, test, type Page } from "@playwright/test";
import {
  boot,
  expectCursor,
  expectNoticeSeen,
  expectStatus,
  gotoRoute,
  NARROW_WINDOW,
  reload,
  rowCellTexts,
  TALL_WIDE_WINDOW,
} from "#e2e/helpers.ts";

async function mdRowLines(page: Page, mdRow: number): Promise<string[]> {
  const rows = await rowCellTexts(
    page,
    `[data-grid-scroll] [data-row][data-line="${String(mdRow)}"]`,
  );

  return rows.map((row) => row.trimEnd());
}

const INTRO = [
  [4, "# Hey there"],
  [
    6,
    "I'm Elan Medoff, a software engineer specializing in web and fullstack development.",
  ],
  [
    8,
    "These days, I spend most of my free time writing my own implementations of popular Neovim plugins: fuzzy finders, file trees, find-and-replace tools, and more.",
  ],
  [10, "I currently work at Wealthfront as a web engineer!"],
] as const;

const KEYMAP_TABLE = [
  [
    18,
    "| Keys             | Action                                                         |",
  ],
  [
    19,
    "| ---------------- | -------------------------------------------------------------- |",
  ],
  [
    20,
    "| gt               | toggle the light and dark theme                                |",
  ],
  [
    21,
    "| h/ArrowLeft      | move left one character                                        |",
  ],
  [
    22,
    "| j/gj/ArrowDown   | move down one screen line                                      |",
  ],
  [
    23,
    "| k/gk/ArrowUp     | move up one screen line                                        |",
  ],
  [
    24,
    "| l/ArrowRight     | move right one character                                       |",
  ],
  [
    25,
    "| {                | to the blank line above the paragraph                          |",
  ],
  [
    26,
    "| }                | to the blank line closing the paragraph                        |",
  ],
  [
    27,
    "| (                | to the start of the current sentence                           |",
  ],
  [
    28,
    "| )                | to the start of the next sentence                              |",
  ],
  [
    29,
    "| +/Enter          | to the first non-blank character of the next line              |",
  ],
  [
    30,
    "| -                | to the first non-blank character of the previous line          |",
  ],
  [
    31,
    "| H                | to the top visible screen line                                 |",
  ],
  [
    32,
    "| M                | to the middle visible screen line                              |",
  ],
  [
    33,
    "| L                | to the bottom visible screen line                              |",
  ],
  [
    34,
    "| w                | to the start of the next word                                  |",
  ],
  [
    35,
    "| b                | to the start of the previous word                              |",
  ],
  [
    36,
    "| e                | to the end of the word                                         |",
  ],
  [
    37,
    "| ge               | to the end of the previous word                                |",
  ],
  [
    38,
    "| W                | to the start of the next WORD                                  |",
  ],
  [
    39,
    "| B                | to the start of the previous WORD                              |",
  ],
  [
    40,
    "| E                | to the end of the WORD                                         |",
  ],
  [
    41,
    "| gE               | to the end of the previous WORD                                |",
  ],
  [
    42,
    "| 0/g0             | to the start of the screen line                                |",
  ],
  [
    43,
    "| ^                | to the first non-blank character of the line                   |",
  ],
  [
    44,
    "| $/g$             | to the end of the screen line                                  |",
  ],
  [
    45,
    "| gg               | to the first line                                              |",
  ],
  [
    46,
    "| G                | to the last line                                               |",
  ],
  [
    47,
    "| g_               | to the last non-blank character of the line                    |",
  ],
  [
    48,
    "| [count]          | repeat a motion; [count]gg and [count]G go to line [count]     |",
  ],
  [
    49,
    "| Ctrl-D           | scroll half a screen down                                      |",
  ],
  [
    50,
    "| Ctrl-U           | scroll half a screen up                                        |",
  ],
  [
    51,
    "| Ctrl-F/Space     | scroll a full screen down                                      |",
  ],
  [
    52,
    "| Ctrl-B/Backspace | scroll a full screen up                                        |",
  ],
  [
    53,
    "| zt               | scroll the cursor's screen line to the top                     |",
  ],
  [
    54,
    "| zz               | scroll the cursor's screen line to the middle                  |",
  ],
  [
    55,
    "| zb               | scroll the cursor's screen line to the bottom                  |",
  ],
  [
    56,
    "| z<CR>            | scroll the cursor's screen line to the top, first non-blank    |",
  ],
  [
    57,
    "| z.               | scroll the cursor's screen line to the middle, first non-blank |",
  ],
  [
    58,
    "| z-               | scroll the cursor's screen line to the bottom, first non-blank |",
  ],
  [
    59,
    "| gf               | follow the link under the cursor                               |",
  ],
  [
    60,
    "| f                | to the next matching character on the line                     |",
  ],
  [
    61,
    "| t                | to just before the next matching character on the line         |",
  ],
  [
    62,
    "| F                | to the previous matching character on the line                 |",
  ],
  [
    63,
    "| T                | to just after the previous matching character on the line      |",
  ],
  [
    64,
    "| ;                | repeat the last find                                           |",
  ],
  [
    65,
    "| ,                | repeat the last find in the opposite direction                 |",
  ],
] as const;

const BELOW_FOLD_KEYMAP_ROWS = 27;

test("the homepage intro renders at its own MdRows", async ({ page }) => {
  await boot(page, { viewport: TALL_WIDE_WINDOW });

  for (const [mdRow, text] of INTRO) {
    expect((await mdRowLines(page, mdRow)).join(" ")).toBe(text);
  }
});

test("the keymap table renders raw, one MdRow per source line of plain text (§3.2)", async ({
  page,
}) => {
  await boot(page, { viewport: TALL_WIDE_WINDOW });

  for (const [mdRow, text] of KEYMAP_TABLE.slice(0, -BELOW_FOLD_KEYMAP_ROWS)) {
    expect(await mdRowLines(page, mdRow)).toEqual([text]);
  }

  const groups = await page
    .locator('[data-grid-scroll] [data-row][data-line="18"] span[data-group]')
    .evaluateAll((els) => [
      ...new Set(els.map((el) => el.getAttribute("data-group"))),
    ]);

  expect(groups).toEqual(["text"]);

  await page.keyboard.press("G");
  for (const [mdRow, text] of KEYMAP_TABLE.slice(-BELOW_FOLD_KEYMAP_ROWS)) {
    await expect.poll(() => mdRowLines(page, mdRow)).toEqual([text]);
  }
});

test("the keymap table wraps like any MdRow and the Cursor walks it (§3.2)", async ({
  page,
}) => {
  await boot(page, { viewport: NARROW_WINDOW });

  await page.keyboard.press("2");
  await page.keyboard.press("1");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 46, screenCol: 0, ch: "|" });
  await expectStatus(page, "/  21:1    NORMAL");

  await expect
    .poll(() => page.locator('[data-row][data-line="20"]').count())
    .toBeGreaterThan(1);
});

test("a fresh visit to / shows no notice, records the keymaps as seen, and no later visit shows it (§16.1)", async ({
  page,
}) => {
  await boot(page, { stored: { noticeSeen: false } });
  const notice = page.locator("[data-notice]");
  await expect(notice).toBeHidden();
  await expectNoticeSeen(page);

  await reload(page);
  await expect(notice).toBeHidden();

  await gotoRoute(page, "/long");
  await expect(notice).toBeHidden();
});
