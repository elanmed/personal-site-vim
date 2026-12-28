import { expect, test, type Page } from "@playwright/test";
import {
  boot,
  expectCursor,
  expectHelpSeen,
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
    "| Keys         | Action                                                     |",
  ],
  [
    19,
    "| ------------ | ---------------------------------------------------------- |",
  ],
  [
    20,
    "| Esc          | close the help dialog                                      |",
  ],
  [
    21,
    "| gt           | toggle the light and dark theme                            |",
  ],
  [
    22,
    "| ?            | toggle the help dialog                                     |",
  ],
  [
    23,
    "| h/ArrowLeft  | move left one character                                    |",
  ],
  [
    24,
    "| j/ArrowDown  | move down one screen line                                  |",
  ],
  [
    25,
    "| k/ArrowUp    | move up one screen line                                    |",
  ],
  [
    26,
    "| l/ArrowRight | move right one character                                   |",
  ],
  [
    27,
    "| {            | to the blank line above the paragraph                      |",
  ],
  [
    28,
    "| }            | to the blank line closing the paragraph                    |",
  ],
  [
    29,
    "| w            | to the start of the next word                              |",
  ],
  [
    30,
    "| b            | to the start of the previous word                          |",
  ],
  [
    31,
    "| e            | to the end of the word                                     |",
  ],
  [
    32,
    "| ge           | to the end of the previous word                            |",
  ],
  [
    33,
    "| W            | to the start of the next WORD                              |",
  ],
  [
    34,
    "| B            | to the start of the previous WORD                          |",
  ],
  [
    35,
    "| E            | to the end of the WORD                                     |",
  ],
  [
    36,
    "| gE           | to the end of the previous WORD                            |",
  ],
  [
    37,
    "| 0            | to the start of the screen line                            |",
  ],
  [
    38,
    "| ^            | to the first non-blank character of the line               |",
  ],
  [
    39,
    "| $            | to the end of the screen line                              |",
  ],
  [
    40,
    "| gg           | to the first line                                          |",
  ],
  [
    41,
    "| G            | to the last line                                           |",
  ],
  [
    42,
    "| [count]      | repeat a motion; [count]gg and [count]G go to line [count] |",
  ],
  [
    43,
    "| Ctrl-D       | scroll half a screen down                                  |",
  ],
  [
    44,
    "| Ctrl-U       | scroll half a screen up                                    |",
  ],
  [
    45,
    "| Ctrl-F       | scroll a full screen down                                  |",
  ],
  [
    46,
    "| Ctrl-B       | scroll a full screen up                                    |",
  ],
  [
    47,
    "| gf           | follow the link under the cursor                           |",
  ],
  [
    48,
    "| f            | to the next matching character on the line                 |",
  ],
  [
    49,
    "| t            | to just before the next matching character on the line     |",
  ],
  [
    50,
    "| F            | to the previous matching character on the line             |",
  ],
  [
    51,
    "| T            | to just after the previous matching character on the line  |",
  ],
  [
    52,
    "| ;            | repeat the last find                                       |",
  ],
  [
    53,
    "| ,            | repeat the last find in the opposite direction             |",
  ],
] as const;

const BELOW_FOLD_KEYMAP_ROWS = 13;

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
  await page.keyboard.press("0");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 42, screenCol: 0, ch: "|" });
  await expectStatus(page, "/  20:1    NORMAL");

  await expect
    .poll(() => page.locator('[data-row][data-line="18"]').count())
    .toBeGreaterThan(1);
});

test("a fresh visit to / shows no dialog, records the keymaps as seen, and no later visit shows it (§16.1)", async ({
  page,
}) => {
  await boot(page, { stored: { helpSeen: false } });
  const dialog = page.locator("dialog[data-help]");
  await expect(dialog).toBeHidden();
  await expectHelpSeen(page);

  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await reload(page);
  await expect(dialog).toBeHidden();

  await gotoRoute(page, "/long");
  await expect(dialog).toBeHidden();
});
