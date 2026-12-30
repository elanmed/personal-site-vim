import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  boot,
  cursorPosition,
  expectCursor,
  expectScrolled,
  expectStatus,
  expectViewport,
  gotoRoute,
  gridMutationCount,
  NARROW_WINDOW,
  TALL_NARROW_WINDOW,
  TALL_WIDE_WINDOW,
  pixelsForRows,
  pressGt,
  recordGridMutations,
  reload,
  rowCellTexts,
  rowHeight,
  storedState,
  viewport,
  WIDE_WINDOW,
  wheelRows,
} from "#e2e/helpers.ts";

test.use({ viewport: NARROW_WINDOW });

const PROBE_TEXT = "AAAAAAAAAA";

function withoutFontPreloads(html: string): string {
  return html
    .split("<link")
    .map((chunk, index) => {
      const prefix = index === 0 ? "" : "<link";
      const tagEnd = chunk.indexOf(">");
      if (tagEnd === -1) return prefix + chunk;
      const tag = chunk.slice(0, tagEnd);
      const isFontPreload =
        tag.includes('rel="preload"') && tag.includes('as="font"');
      return isFontPreload ? chunk.slice(tagEnd + 1) : prefix + chunk;
    })
    .join("");
}

interface BoxMetrics {
  width: number;
  height: number;
}

async function probeMetrics(
  page: Page,
  fontFamily: string,
): Promise<BoxMetrics> {
  return page.evaluate(
    ({ family, text }) => {
      const probe = document.createElement("span");
      probe.style.cssText = `position: absolute; visibility: hidden; white-space: pre; font-family: ${family}; font-size: 20px`;
      probe.textContent = text;
      document.body.append(probe);
      const rect = probe.getBoundingClientRect();
      probe.remove();
      return { width: rect.width, height: rect.height };
    },
    { family: fontFamily, text: PROBE_TEXT },
  );
}

async function measureCell(page: Page): Promise<BoxMetrics> {
  return page
    .locator("[data-row] span[data-group]")
    .first()
    .evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
}

function expectCellMatchesProbe(cell: BoxMetrics, probe: BoxMetrics): void {
  expect(cell.width).toBe(probe.width / PROBE_TEXT.length + 1);
  expect(cell.height).toBe(probe.height + 8);
}

async function rowFindRanks(
  page: Page,
  rowIndex: number,
): Promise<(string | null)[]> {
  return page
    .locator(`[data-row="${String(rowIndex)}"] span[data-group]`)
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-find-rank")));
}

async function cellPaint(
  cell: Locator,
): Promise<{ color: string; fontWeight: string; fontStyle: string }> {
  return cell.evaluate((el) => ({
    color: getComputedStyle(el).color,
    fontWeight: getComputedStyle(el).fontWeight,
    fontStyle: getComputedStyle(el).fontStyle,
  }));
}

const PARAGRAPH =
  "I'm Elan Medoff, a software engineer specializing in web and fullstack development.";

test("paints each MdRow as ScreenRows of ScreenCells, every ScreenRow exactly cols ScreenCells (§10.1–10.2, §11.1)", async ({
  page,
}) => {
  await boot(page);

  const { cols } = await viewport(page);

  expect(cols).toBe(23);
  await expectRowWidths(page, 23);

  const heading = page.locator('[data-row][data-line="4"]');
  await expect(heading).toHaveCount(1);
  expect(await rowCellTexts(page, '[data-row][data-line="4"]')).toEqual([
    "# Hey there".padEnd(cols, " "),
  ]);
});

test("an empty MdRow is one blank MdRow (§10.2)", async ({ page }) => {
  await boot(page);

  const blank = page.locator('[data-row][data-line="1"]');

  await expect(blank).toHaveCount(1);
  expect(
    (await rowCellTexts(page, '[data-row][data-line="1"]')).map((text) =>
      text.trim(),
    ),
  ).toEqual([""]);
});

test("a paragraph wraps greedily with no prefix and loses no chars (§10.2)", async ({
  page,
}) => {
  await boot(page, { viewport: TALL_NARROW_WINDOW });

  const wrapped = page.locator('[data-row][data-line="6"]');

  await expect.poll(async () => wrapped.count()).toBeGreaterThan(1);

  const texts = await rowCellTexts(page, '[data-row][data-line="6"]');

  for (const text of texts.slice(1)) {
    expect(text.startsWith(" ")).toBe(false);
  }
  expect(texts.map((text) => text.trimEnd()).join(" ")).toBe(PARAGRAPH);
});

test("the first painted grid already carries the grid font's cellW and cellH without relying on the preloads (§10.1, decision 23)", async ({
  page,
}) => {
  await page.route("**/", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      contentType: "text/html",
      body: withoutFontPreloads(await response.text()),
    });
  });
  await page.addInitScript(() => {
    const watcher = new MutationObserver(() => {
      const root = document.getElementById("root");
      const cell = document.querySelector("[data-row] span[data-group]");
      if (root === null || cell === null) return;
      if (root.getAttribute("data-app-ready") === null) return;

      watcher.disconnect();
      const rect = cell.getBoundingClientRect();
      root.setAttribute("data-first-paint-width", String(rect.width));
      root.setAttribute("data-first-paint-height", String(rect.height));
    });
    watcher.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
    });
  });

  await boot(page);

  const painted = await page.locator("#root").evaluate((el) => {
    const width = el.getAttribute("data-first-paint-width");
    const height = el.getAttribute("data-first-paint-height");
    return width === null || height === null
      ? null
      : { width: Number(width), height: Number(height) };
  });
  await page.evaluate(() => document.fonts.ready);
  const font = await probeMetrics(page, '"Comic Mono", monospace');

  expect(painted).not.toBeNull();
  if (painted === null) return;

  expectCellMatchesProbe(painted, font);
});

test("a failed grid font load still renders the grid in the fallback stack (§9, decision 23)", async ({
  page,
}) => {
  await page.route("**/fonts/*.ttf", (route) => route.abort());

  await boot(page);

  const fallback = await probeMetrics(page, "monospace");
  const cell = await measureCell(page);

  expect(cell.width).toBeCloseTo(fallback.width / PROBE_TEXT.length + 1, 1);
  expect(cell.height).toBeCloseTo(fallback.height + 8, 1);
});

test("each Cell is padded beyond the font box with the char centred (§10.1)", async ({
  page,
}) => {
  await boot(page);

  await page.evaluate(() => document.fonts.ready);

  const probe = await page
    .locator('[aria-hidden="true"]')
    .evaluate((el) => el.getBoundingClientRect());
  const metrics = await page
    .locator("[data-row] span[data-group]")
    .first()
    .evaluate((el) => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      return {
        height: box.height,
        width: box.width,
        cellCentreX: box.left + box.width / 2,
        cellCentreY: box.top + box.height / 2,
        textCentreX: text.left + text.width / 2,
        textCentreY: text.top + text.height / 2,
      };
    });

  expectCellMatchesProbe(metrics, probe);
  expect(metrics.textCentreY).toBeCloseTo(metrics.cellCentreY, 0);
  expect(metrics.textCentreX).toBeCloseTo(metrics.cellCentreX, 0);
});

test("numbers each MdRow in the Gutter on its first ScreenRow, blank on continuations (§10.6, §11.1)", async ({
  page,
}) => {
  await boot(page);

  const texts = await page
    .locator("[data-grid-scroll] [data-gutter]")
    .evaluateAll((els) => els.map((el) => el.textContent));

  expect(texts).toEqual([
    "  1 ",
    "    ",
    "    ",
    "  2 ",
    "  3 ",
    "  4 ",
    "  5 ",
    "  6 ",
    "  7 ",
    "    ",
  ]);

  const row = page.locator('[data-row="2"]');
  const gutterBox = await row.locator("[data-gutter]").boundingBox();
  const padBox = await row.locator("[data-gutter-pad]").boundingBox();
  const cellBox = await row.locator("span[data-group]").first().boundingBox();

  expect(gutterBox).not.toBeNull();
  expect(padBox).not.toBeNull();
  expect(cellBox).not.toBeNull();
  if (gutterBox === null || padBox === null || cellBox === null) return;
  expect(gutterBox.width).toBeCloseTo(cellBox.width * 4, 0);
  expect(gutterBox.height).toBeCloseTo(cellBox.height, 0);
  expect(padBox.width).toBeCloseTo(cellBox.width, 0);
  expect(gutterBox.x + gutterBox.width).toBeCloseTo(padBox.x, 0);
  expect(padBox.x + padBox.width).toBeCloseTo(cellBox.x, 0);

  const advance = await row.locator("[data-gutter]").evaluate((el) => {
    const node = el.firstChild;
    if (node === null) return null;

    const rectOf = (index: number) => {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      return range.getBoundingClientRect();
    };

    return rectOf(1).left - rectOf(0).left;
  });

  expect(advance).not.toBeNull();
  if (advance === null) return;
  expect(advance).toBeCloseTo(cellBox.width, 0);
});

test("keeps the Gutter's cells when the window is narrower than the Gutter plus one cell (§10.1, §10.6)", async ({
  page,
}) => {
  await boot(page, { viewport: { width: 60, height: 240 } });

  await expectViewport(page, { cols: 1 });

  const gutterBox = await page.locator("[data-gutter]").first().boundingBox();
  const cellBox = await page.locator("span[data-group]").first().boundingBox();

  expect(gutterBox).not.toBeNull();
  expect(cellBox).not.toBeNull();
  if (gutterBox === null || cellBox === null) return;
  expect(cellBox.width).toBeCloseTo(12, 0);
  expect(gutterBox.width).toBeCloseTo(48, 0);
});

test("the Gutter keeps its width down the document and its numbers scroll with the Rows (§10.6)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, 100000);
  await expect
    .poll(async () => (await renderedRowIndices(page)).at(-1))
    .toBe(261);

  const mdRow = page.locator('[data-grid-scroll] [data-row][data-line="108"]');
  const gutters = await mdRow
    .locator("[data-gutter]")
    .evaluateAll((els) => els.map((el) => el.textContent));

  expect(gutters).toEqual([
    " 109 ",
    "     ",
    "     ",
    "     ",
    "     ",
    "     ",
    "     ",
    "     ",
  ]);

  const gutterBox = await mdRow.locator("[data-gutter]").first().boundingBox();
  const cellBox = await mdRow.locator("span[data-group]").first().boundingBox();

  expect(gutterBox).not.toBeNull();
  expect(cellBox).not.toBeNull();
  if (gutterBox === null || cellBox === null) return;
  expect(gutterBox.width).toBeCloseTo(cellBox.width * 5, 0);
});

test("paints the Gutter numbers with the lineNr palette variable in both themes (§10.6, §15.2)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });

  const gutter = page.locator("[data-gutter]").first();

  expect(
    await gutter.evaluate((el) => ({
      color: getComputedStyle(el).color,
      backgroundColor: getComputedStyle(el).backgroundColor,
    })),
  ).toEqual({
    color: "rgb(150, 152, 150)",
    backgroundColor: "rgb(40, 42, 46)",
  });
  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(
    await gutter.evaluate((el) => ({
      color: getComputedStyle(el).color,
      backgroundColor: getComputedStyle(el).backgroundColor,
    })),
  ).toEqual({
    color: "rgb(180, 183, 180)",
    backgroundColor: "rgb(224, 224, 224)",
  });
});

test("paints the ScreenRow holding the Cursor with the cursorLine background (§12.3, §15.2)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });

  const lines = page.locator("[data-cursorline]");

  await expect(lines).toHaveCount(1);
  await expect(lines.first()).toHaveAttribute("data-row", "0");
  expect(
    await lines.first().evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(40, 42, 46)");

  await page.keyboard.press("j");

  await expect(lines).toHaveCount(1);
  await expect(lines.first()).toHaveAttribute("data-row", "1");

  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(
    await lines.first().evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(224, 224, 224)");
});

test("the status row starts at column 0 and spans cols plus the Gutter (§13.1, §10.6)", async ({
  page,
}) => {
  await boot(page);

  const { cols } = await viewport(page);
  const row = page.locator('[data-row="2"]');
  const statusBox = await page.locator("[data-status]").boundingBox();
  const rowBox = await row.boundingBox();
  const gutterBox = await row.locator("[data-gutter]").boundingBox();
  const padBox = await row.locator("[data-gutter-pad]").boundingBox();
  const cellBox = await row.locator("span[data-group]").first().boundingBox();

  expect(statusBox).not.toBeNull();
  expect(rowBox).not.toBeNull();
  expect(gutterBox).not.toBeNull();
  expect(padBox).not.toBeNull();
  expect(cellBox).not.toBeNull();
  if (
    statusBox === null ||
    rowBox === null ||
    gutterBox === null ||
    padBox === null ||
    cellBox === null
  ) {
    return;
  }

  // The Row spans the 21 cols beside its Gutter and padding cell, the status
  // row at least all of them, from column 0.
  expect(rowBox.width).toBeCloseTo(
    gutterBox.width + padBox.width + cols * cellBox.width,
    0,
  );
  expect(statusBox.x).toBeCloseTo(rowBox.x, 0);
  expect(statusBox.width).toBeGreaterThanOrEqual(rowBox.width);

  const textLeft = await page.locator("[data-status]").evaluate((el) => {
    const node = el.firstChild;
    if (node === null) return null;

    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, 1);
    return range.getBoundingClientRect().left;
  });

  expect(textLeft).not.toBeNull();
  if (textLeft === null) return;
  expect(textLeft).toBeCloseTo(cellBox.x, 0);
});

test("a click on the Gutter does nothing (§10.6, §17)", async ({ page }) => {
  await boot(page);

  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");

  const box = await page.locator("[data-gutter]").first().boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });
  await expectStatus(page, "/   1:2    NORMAL");
});

test("the status row sits below the scroll container and never scrolls (§11.2)", async ({
  page,
}) => {
  await boot(page);

  const scroll = page.locator("[data-grid-scroll]");
  const status = page.locator("[data-status]");
  const row = page.locator("[data-row]").first();

  await expect(status).toBeVisible();

  const rowBox = await row.boundingBox();
  const scrollBox = await scroll.boundingBox();
  const statusBox = await status.boundingBox();

  expect(rowBox).not.toBeNull();
  expect(scrollBox).not.toBeNull();
  expect(statusBox).not.toBeNull();
  if (rowBox === null || scrollBox === null || statusBox === null) return;

  expect(statusBox.y).toBeCloseTo(scrollBox.y + scrollBox.height, 0);
  expect(statusBox.height).toBeCloseTo(rowBox.height, 0);
  expect(scrollBox.height % rowBox.height).toBeLessThanOrEqual(1);

  await scroll.evaluate((el) => {
    el.scrollTo(0, 200);
  });
  await expectScrolled(page);

  const afterBox = await status.boundingBox();
  expect(afterBox?.y).toBeCloseTo(statusBox.y, 0);
});

test("the status row reads the route, 1-based logical position and mode in the StatusLine group (§13.1, §13.4, §15.2)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });

  const status = page.locator("[data-status]");

  await expect(status).toBeVisible();
  expect(await status.textContent()).toBe("/   1:1    NORMAL");
  expect(await status.getAttribute("data-group")).toBe("StatusLine");

  const statusBox = await status.boundingBox();
  const scrollBox = await page.locator("[data-grid-scroll]").boundingBox();
  expect(statusBox).not.toBeNull();
  expect(scrollBox).not.toBeNull();
  if (statusBox === null || scrollBox === null) return;
  expect(statusBox.x).toBeCloseTo(scrollBox.x, 0);
  await expectDarkStatusPalette(page);
});

async function expectDarkStatusPalette(page: Page) {
  expect(
    await page.locator("[data-status]").evaluate((el) => ({
      color: getComputedStyle(el).color,
      backgroundColor: getComputedStyle(el).backgroundColor,
    })),
  ).toEqual({
    color: "rgb(197, 200, 198)",
    backgroundColor: "rgb(40, 42, 46)",
  });
}

test("the status row tracks the Cursor's logical position as it moves (§13.1)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");

  await page.keyboard.press("$");
  await expectStatus(page, "/   1:23   NORMAL");

  await page.keyboard.press("h");
  await expectStatus(page, "/   1:22   NORMAL");

  await page.keyboard.press("^");
  await expectStatus(page, "/   1:1    NORMAL");

  await page.keyboard.press("w");
  await expectStatus(page, "/   1:4    NORMAL");

  await page.keyboard.press("j");
  await expectStatus(page, "/   1:27   NORMAL");

  await page.keyboard.press("k");
  await expectStatus(page, "/   1:4    NORMAL");

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await expectStatus(page, "/   1:47   NORMAL");
});

test("the status row shows the route of the current document (§13.1)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await expectStatus(page, "/long    1:1    NORMAL");

  await boot(page, { path: "/l%6fng" });
  await expectStatus(page, "/long    1:1    NORMAL");
});

test("paints Cells from the dark palette variables keyed by group name (§4.4, §15.2)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark", viewport: WIDE_WINDOW });

  const line = page.locator('[data-row][data-line="4"]');
  const marker = page
    .locator('[data-group="punctuation.special"]:not([data-cursor])')
    .first();
  const heading = line.locator('[data-group="markup.heading.1"]').first();
  const strong = page.locator('[data-group="markup.strong"]').first();

  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(29, 31, 33)");
  expect(await marker.evaluate((el) => getComputedStyle(el).color)).toBe(
    "rgb(150, 152, 150)",
  );
  expect(await heading.evaluate((el) => getComputedStyle(el).color)).toBe(
    "rgb(222, 147, 95)",
  );
  expect(await strong.evaluate((el) => getComputedStyle(el).fontWeight)).toBe(
    "700",
  );
});

test("paints the Cursor group over the Cursor's Cell while its span keeps its own data-group (§12.3)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });

  const painted = page.locator("[data-cursor]");

  await expect(painted).toHaveCount(1);
  expect(await painted.textContent()).toBe("*");

  const row = page.locator('[data-row="0"]');
  const cells = row.locator("span[data-group]");

  expect(await cells.nth(0).getAttribute("data-group")).toBe(
    "punctuation.delimiter",
  );
  expect(await cells.nth(3).getAttribute("data-group")).toBe("markup.strong");
  expect(
    await painted.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(197, 200, 198)");
  expect(await painted.evaluate((el) => getComputedStyle(el).color)).toBe(
    "rgb(29, 31, 33)",
  );
});

test("the keymap moves the Cursor across Rows and along the Line (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });

  await page.keyboard.press("l");
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });

  await page.keyboard.press("$");
  await expectCursor(page, { screenRow: 0, screenCol: 22, ch: " " });

  await page.keyboard.press("0");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });

  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 1, screenCol: 0, ch: "[" });

  await page.keyboard.press("k");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });
});

test("the arrow keys move the Cursor as h j k l (§12.2)", async ({ page }) => {
  await boot(page);

  await page.keyboard.press("ArrowRight");
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });

  await page.keyboard.press("ArrowDown");
  await expectCursor(page, { screenRow: 1, screenCol: 1, ch: "r" });

  await page.keyboard.press("ArrowUp");
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });

  await page.keyboard.press("ArrowLeft");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });
});

test("e repeats from one word's last Cell to the next word's last Cell (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 0, screenCol: 2, ch: "[" });

  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 0, screenCol: 9, ch: "d" });

  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 0, screenCol: 10, ch: "." });
});

test("ge moves to the previous word's last Cell and a count repeats the step (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 0, screenCol: 13, ch: "v" });

  await page.keyboard.press("g");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 0, screenCol: 10, ch: "." });

  await page.keyboard.press("2");
  await page.keyboard.press("g");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 0, screenCol: 2, ch: "[" });
});

test("W, B, E and gE step across WORDs and a count repeats the step (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("W");
  await expectCursor(page, { screenRow: 0, screenCol: 21, ch: "·" });

  await page.keyboard.press("2");
  await page.keyboard.press("W");
  await expectCursor(page, { screenRow: 1, screenCol: 18, ch: "·" });

  await page.keyboard.press("B");
  await expectCursor(page, { screenRow: 1, screenCol: 0, ch: "[" });

  await page.keyboard.press("E");
  await expectCursor(page, { screenRow: 1, screenCol: 16, ch: ")" });

  await page.keyboard.press("g");
  await page.keyboard.press("E");
  await expectCursor(page, { screenRow: 0, screenCol: 21, ch: "·" });
});

test("} and { step across paragraphs and clamp at the Document's ends (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("1");
  await page.keyboard.press("G");
  await expectStatus(page, "/links  1:1   NORMAL");

  await page.keyboard.press("}");
  await expectStatus(page, "/links  2:1   NORMAL");

  await page.keyboard.press("}");
  await expectStatus(page, "/links  4:1   NORMAL");

  await page.keyboard.press("{");
  await expectStatus(page, "/links  2:1   NORMAL");

  await page.keyboard.press("9");
  await page.keyboard.press("9");
  await page.keyboard.press("}");
  await expectStatus(page, "/links  9:1   NORMAL");

  await page.keyboard.press("{");
  await expectStatus(page, "/links  8:1   NORMAL");

  await page.keyboard.press("1");
  await page.keyboard.press("G");
  await page.keyboard.press("2");
  await page.keyboard.press("}");
  await expectStatus(page, "/links  4:1   NORMAL");

  await page.keyboard.press("{");
  await page.keyboard.press("{");
  await expectStatus(page, "/links  1:1   NORMAL");
});

test(") and ( step across Sentences and clamp at the Document's ends (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectStatus(page, "/long    7:1    NORMAL");

  await page.keyboard.press(")");
  await expectStatus(page, "/long    7:56   NORMAL");

  await page.keyboard.press(")");
  await expectStatus(page, "/long    9:1    NORMAL");

  await page.keyboard.press("(");
  await expectStatus(page, "/long    7:56   NORMAL");

  await page.keyboard.press("(");
  await expectStatus(page, "/long    7:1    NORMAL");

  await page.keyboard.press("(");
  await expectStatus(page, "/long    5:1    NORMAL");

  await page.keyboard.press("3");
  await page.keyboard.press("(");
  await expectStatus(page, "/long    1:1    NORMAL");

  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("2");
  await page.keyboard.press(")");
  await expectStatus(page, "/long    9:1    NORMAL");
});

test("+, - and Enter step across MdRows and clamp at the Document's ends (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await expectStatus(page, "/links  1:1   NORMAL");

  await page.keyboard.press("+");
  await expectStatus(page, "/links  2:1   NORMAL");

  await page.keyboard.press("Enter");
  await expectStatus(page, "/links  3:1   NORMAL");

  await page.keyboard.press("-");
  await expectStatus(page, "/links  2:1   NORMAL");

  await page.keyboard.press("2");
  await page.keyboard.press("+");
  await expectStatus(page, "/links  4:1   NORMAL");

  await page.keyboard.press("2");
  await page.keyboard.press("Enter");
  await expectStatus(page, "/links  6:1   NORMAL");

  await page.keyboard.press("9");
  await page.keyboard.press("G");
  await page.keyboard.press("+");
  await expectStatus(page, "/links  9:1   NORMAL");

  await page.keyboard.press("1");
  await page.keyboard.press("G");
  await page.keyboard.press("-");
  await expectStatus(page, "/links  1:1   NORMAL");
});

test("g_ lands on the MdRow's last non-blank and gj, gk, g0, g$ alias j, k, 0, $ (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectStatus(page, "/links  7:1   NORMAL");

  await page.keyboard.press("$");
  await page.keyboard.press("g");
  await page.keyboard.press("0");
  await expectStatus(page, "/links  7:1   NORMAL");

  await page.keyboard.press("g");
  await page.keyboard.press("$");
  await expectStatus(page, "/links  7:16  NORMAL");

  await page.keyboard.press("3");
  await page.keyboard.press("g");
  await page.keyboard.press("_");
  await expectStatus(page, "/links  7:16  NORMAL");

  await page.keyboard.press("g");
  await page.keyboard.press("k");
  await expectStatus(page, "/links  6:1   NORMAL");

  await page.keyboard.press("g");
  await page.keyboard.press("j");
  await expectStatus(page, "/links  7:16  NORMAL");

  await page.keyboard.press("j");
  await expectStatus(page, "/links  8:1   NORMAL");
});

test("f and t land on the next matching Cell and a count repeats the find (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });

  await page.keyboard.press("f");
  await expect(page.locator("[data-status-pending]")).toHaveText("f");
  await page.keyboard.press("o");
  await expectCursor(page, { screenRow: 8, screenCol: 2, ch: "o" });
  await expectStatus(page, "/links  7:3   NORMAL");
  await expect(page.locator("[data-status-pending]")).toHaveText("");

  await page.keyboard.press("t");
  await page.keyboard.press("d");
  await expectCursor(page, { screenRow: 8, screenCol: 8, ch: "n" });

  await page.keyboard.press("0");
  await page.keyboard.press("3");
  await page.keyboard.press("f");
  await expect(page.locator("[data-status-pending]")).toHaveText("3f");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 10, ch: "e" });
  await expectStatus(page, "/links  7:11  NORMAL");
});

test("F and T land on the previous matching Cell and a count repeats the find (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });

  await page.keyboard.press("F");
  await expect(page.locator("[data-status-pending]")).toHaveText("F");
  await page.keyboard.press("z");
  await expectStatus(page, 'no "z" on line');
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });

  await page.keyboard.press("f");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 4, ch: "e" });

  await page.keyboard.press("F");
  await page.keyboard.press("h");
  await expectCursor(page, { screenRow: 8, screenCol: 1, ch: "h" });
  await expectStatus(page, "/links  7:2   NORMAL");
  await expect(page.locator("[data-status-pending]")).toHaveText("");

  await page.keyboard.press("$");
  await page.keyboard.press("T");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 11, ch: "x" });

  await page.keyboard.press("$");
  await page.keyboard.press("2");
  await page.keyboard.press("F");
  await expect(page.locator("[data-status-pending]")).toHaveText("2F");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 4, ch: "e" });
  await expectStatus(page, "/links  7:5   NORMAL");
});

test("a find reaches a match on another ScreenRow of the same wrapped MdRow (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("1");
  await page.keyboard.press("G");

  await page.keyboard.press("f");
  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 2, screenCol: 4, ch: "g" });
  await expectStatus(page, "/links  1:48  NORMAL");

  await page.keyboard.press("1");
  await page.keyboard.press("G");
  await page.keyboard.press("t");
  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 2, screenCol: 3, ch: "o" });
});

test("a find with no match ahead keeps the Cursor and quotes the character (§12.2, §13.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("f");
  await page.keyboard.press("z");
  await expectStatus(page, 'no "z" on line');
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });

  await page.keyboard.press("G");
  await page.keyboard.press("$");
  await page.keyboard.press("f");
  await page.keyboard.press("[");
  await expectStatus(page, 'no "[" on line');
  await expectCursor(page, { screenRow: 10, screenCol: 23, ch: "l" });

  await page.keyboard.press("f");
  await page.keyboard.press(" ");
  await expectStatus(page, 'no " " on line');
  await expectCursor(page, { screenRow: 10, screenCol: 23, ch: "l" });
});

test("a find's argument that is not one character cancels it (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("f");
  await expect(page.locator("[data-status-pending]")).toHaveText("f");

  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-status-pending]")).toHaveText("");
  await expectStatus(page, "/links  7:1   NORMAL");
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });
});

test("; repeats the last find and , repeats it backwards (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");

  await page.keyboard.press("f");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 4, ch: "e" });

  await page.keyboard.press(";");
  await expectCursor(page, { screenRow: 8, screenCol: 10, ch: "e" });

  await page.keyboard.press(",");
  await expectCursor(page, { screenRow: 8, screenCol: 4, ch: "e" });

  await page.keyboard.press(";");
  await expectCursor(page, { screenRow: 8, screenCol: 10, ch: "e" });
  await expectStatus(page, "/links  7:11  NORMAL");
});

test("; repeats a till find and , repeats it backwards (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");

  await page.keyboard.press("t");
  await page.keyboard.press("e");
  await expectStatus(page, "/links  7:4   NORMAL");

  await page.keyboard.press(";");
  await expectStatus(page, "/links  7:10  NORMAL");

  await page.keyboard.press(",");
  await expectStatus(page, "/links  7:6   NORMAL");
});

test("a counted ; lands on the count's match and clamps at the last (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("1");
  await page.keyboard.press("G");

  await page.keyboard.press("f");
  await page.keyboard.press("e");
  await expectStatus(page, "/links  1:4   NORMAL");

  await page.keyboard.press("3");
  await page.keyboard.press(";");
  await expectStatus(page, "/links  1:26  NORMAL");

  await page.keyboard.press("9");
  await page.keyboard.press("9");
  await page.keyboard.press(";");
  await expectStatus(page, "/links  1:39  NORMAL");

  await page.keyboard.press(",");
  await expectStatus(page, "/links  1:35  NORMAL");
});

test("; and , before any find report no previous find and leave the Cursor put (§12.2, §13.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("l");
  await expectStatus(page, "/links  1:2   NORMAL");

  await page.keyboard.press(";");
  await expectStatus(page, "no previous find");

  await page.keyboard.press(",");
  await expectStatus(page, "no previous find");

  await page.keyboard.press("l");
  await expectStatus(page, "/links  1:3   NORMAL");
});

test("a reload or a route change forgets the last find (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("f");
  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 4, ch: "e" });

  await reload(page);
  await page.keyboard.press(";");
  await expectStatus(page, "no previous find");

  await page.keyboard.press("g");
  await page.keyboard.press("g");
  await page.keyboard.press("f");
  await page.keyboard.press("e");
  await expectStatus(page, "/links  1:4   NORMAL");

  await gotoRoute(page, "/blog");
  await page.keyboard.press(";");
  await expectStatus(page, "no previous find");
});

test("a pending find ranks the Cells beyond the Cursor, its count ranks the same, and it clears when the find lands (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });

  const ranked = [
    null,
    "1",
    "1",
    "1",
    "1",
    "1",
    "1",
    "1",
    "1",
    "1",
    "2",
    "1",
    "1",
    "2",
    "2",
    "1",
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ];

  await page.keyboard.press("f");
  await expect(page.locator("[data-status-pending]")).toHaveText("f");
  expect(await rowFindRanks(page, 8)).toEqual(ranked);

  await page.keyboard.press("e");
  await expectCursor(page, { screenRow: 8, screenCol: 4, ch: "e" });
  expect(await page.locator("[data-find-rank]").count()).toBe(0);

  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("3");
  await page.keyboard.press("f");
  await expect(page.locator("[data-status-pending]")).toHaveText("3f");
  expect(await rowFindRanks(page, 8)).toEqual(ranked);
});

test("a pending find clears when it misses or cancels (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");

  await page.keyboard.press("f");
  await expect(page.locator("[data-find-rank]").first()).toBeVisible();
  await page.keyboard.press("z");
  await expectStatus(page, 'no "z" on line');
  expect(await page.locator("[data-find-rank]").count()).toBe(0);

  await page.keyboard.press("f");
  await expect(page.locator("[data-find-rank]").first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-status-pending]")).toHaveText("");
  expect(await page.locator("[data-find-rank]").count()).toBe(0);

  await page.keyboard.press("f");
  await expect(page.locator("[data-find-rank]").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-status-pending]")).toHaveText("");
  expect(await page.locator("[data-find-rank]").count()).toBe(0);
});

test("a pending backward find ranks outward leftwards with the nearest match at rank 1 (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("$");
  await expectCursor(page, { screenRow: 8, screenCol: 15, ch: ")" });

  const ranked = [
    "1",
    "1",
    "1",
    "2",
    "2",
    "1",
    "1",
    "1",
    "1",
    "2",
    "1",
    "1",
    "1",
    "1",
    "1",
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ];

  await page.keyboard.press("F");
  expect(await rowFindRanks(page, 8)).toEqual(ranked);

  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-status-pending]")).toHaveText("");
  await page.keyboard.press("T");
  expect(await rowFindRanks(page, 8)).toEqual(ranked);
});

test("a pending find ranks across every ScreenRow of a wrapped MdRow (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });

  await page.keyboard.press("f");

  expect(await rowFindRanks(page, 1)).toEqual([
    "2",
    "1",
    "4",
    "1",
    "1",
    "2",
    "4",
    "2",
    "2",
    "2",
    "2",
    "4",
    "2",
    "2",
    "3",
    "4",
    "2",
    "3",
    "2",
    "4",
    null,
    null,
    null,
    null,
  ]);
  expect(await rowFindRanks(page, 2)).toEqual([
    "3",
    "1",
    "2",
    "1",
    "1",
    "3",
    "3",
    "3",
    "2",
    "3",
    "2",
    "2",
    "3",
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
});

test("the find highlight paints its four ranks over each Cell's own group (§12.2)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });
  await page.keyboard.press("5");
  await page.keyboard.press("G");
  await page.keyboard.press("f");

  const heading = page.locator('[data-row][data-line="4"] span[data-group]');

  expect(await heading.nth(3).getAttribute("data-group")).toBe(
    "markup.heading.1",
  );
  expect(await heading.nth(3).getAttribute("data-find-rank")).toBe("1");
  expect(await cellPaint(heading.nth(3))).toEqual({
    color: "rgb(197, 200, 198)",
    fontWeight: "400",
    fontStyle: "normal",
  });

  expect(await heading.nth(10).getAttribute("data-find-rank")).toBe("3");
  expect(await cellPaint(heading.nth(10))).toEqual({
    color: "rgb(204, 102, 102)",
    fontWeight: "400",
    fontStyle: "normal",
  });

  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("f");

  expect(await cellPaint(page.locator('[data-find-rank="2"]').first())).toEqual(
    {
      color: "rgb(240, 198, 116)",
      fontWeight: "400",
      fontStyle: "normal",
    },
  );

  expect(await cellPaint(page.locator('[data-find-rank="4"]').first())).toEqual(
    {
      color: "rgb(150, 152, 150)",
      fontWeight: "400",
      fontStyle: "normal",
    },
  );
});

test("a pending find keeps each Cell's own weight and slant (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long", colorScheme: "dark" });
  await page.keyboard.press("1");
  await page.keyboard.press("9");
  await page.keyboard.press("G");
  await page.keyboard.press("f");

  const bold = page
    .locator('[data-group="markup.strong"][data-find-rank]')
    .first();
  const boldWarn = page
    .locator('[data-group="markup.strong"][data-find-rank="2"]')
    .first();
  const italic = page
    .locator('[data-group="markup.italic"][data-find-rank="3"]')
    .first();
  const plain = page.locator('[data-group="text"][data-find-rank="2"]').nth(1);

  expect(await bold.textContent()).toBe("b");
  expect(await cellPaint(bold)).toEqual({
    color: "rgb(197, 200, 198)",
    fontWeight: "700",
    fontStyle: "normal",
  });

  expect(await boldWarn.textContent()).toBe("o");
  expect(await cellPaint(boldWarn)).toEqual({
    color: "rgb(240, 198, 116)",
    fontWeight: "700",
    fontStyle: "normal",
  });

  expect(await italic.textContent()).toBe("t");
  expect(await cellPaint(italic)).toEqual({
    color: "rgb(204, 102, 102)",
    fontWeight: "400",
    fontStyle: "italic",
  });

  expect(await plain.textContent()).toBe("e");
  expect(await cellPaint(plain)).toEqual({
    color: "rgb(240, 198, 116)",
    fontWeight: "400",
    fontStyle: "normal",
  });
});

test("a pending find survives a scroll and a reflow (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/links" });
  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("f");

  const eCell = page.locator('[data-row="8"] span[data-group]').nth(4);
  await expect(eCell).toHaveAttribute("data-find-rank", "1");

  await wheelRows(page, 1);
  await expect(eCell).toHaveAttribute("data-find-rank", "1");
  await expect(page.locator("[data-status-pending]")).toHaveText("f");

  await page.setViewportSize(TALL_NARROW_WINDOW);
  await expectCursor(page, { screenRow: 8, screenCol: 0, ch: "[" });
  await expect.poll(() => eCell.getAttribute("data-find-rank")).toBe("1");
  await expect(page.locator("[data-status-pending]")).toHaveText("f");
});

test("the Cursor Cell pulses (§12.3)", async ({ page }) => {
  await boot(page);

  const animation = await page.locator("[data-cursor]").evaluate((el) => ({
    name: getComputedStyle(el).animationName,
    duration: getComputedStyle(el).animationDuration,
  }));

  expect(animation).toEqual({ name: "cursor-pulse", duration: "1.8s" });
});

async function paintedCursorStyle(page: Page) {
  return page.locator("[data-cursor]").evaluate((el) => ({
    fontWeight: getComputedStyle(el).fontWeight,
    fontStyle: getComputedStyle(el).fontStyle,
    color: getComputedStyle(el).color,
    backgroundColor: getComputedStyle(el).backgroundColor,
  }));
}

test("the Cursor's Cell drops the Char's own weight and slant (§12.3)", async ({
  page,
}) => {
  await boot(page, {
    path: "/long",
    colorScheme: "dark",
    viewport: WIDE_WINDOW,
  });
  await page.keyboard.press("1");
  await page.keyboard.press("9");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 31, screenCol: 0, ch: "S" });

  const painted = {
    fontWeight: "400",
    fontStyle: "normal",
    color: "rgb(29, 31, 33)",
    backgroundColor: "rgb(197, 200, 198)",
  };
  const strong = await page
    .locator('[data-group="markup.strong"]')
    .first()
    .boundingBox();
  expect(strong).not.toBeNull();
  if (strong === null) return;

  await page.mouse.click(
    strong.x + strong.width / 2,
    strong.y + strong.height / 2,
  );
  expect(await paintedCursorStyle(page)).toEqual(painted);

  const italic = await page
    .locator('[data-group="markup.italic"]')
    .first()
    .boundingBox();
  expect(italic).not.toBeNull();
  if (italic === null) return;

  await page.mouse.click(
    italic.x + italic.width / 2,
    italic.y + italic.height / 2,
  );
  expect(await paintedCursorStyle(page)).toEqual(painted);
});

test("$ stops at the current ScreenRow's last Cell (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await page.keyboard.press("$");

  await expectCursor(page, { screenRow: 2, screenCol: 12, ch: ")" });
});

test("0 stops at the current ScreenRow's first Cell (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await page.keyboard.press("$");
  await page.keyboard.press("l");
  await page.keyboard.press("l");

  await expectCursor(page, { screenRow: 2, screenCol: 12, ch: ")" });

  await page.keyboard.press("0");
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });
});

test("the Cursor is stored in localStorage and restored on refresh (§12.1)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("l");
  await page.keyboard.press("l");

  expect((await storedState(page)).cursor).toBe(
    '{"mdRow":0,"mdCol":2,"desiredColumn":2}',
  );

  await reload(page);

  await expectCursor(page, { screenRow: 0, screenCol: 2, ch: "[" });
  await expectViewport(page, { topRow: 0 });
});

test("a reload opens the Viewport at the restored Cursor's ScreenRow (§12.1, §10.5)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: WIDE_WINDOW });

  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 158, screenCol: 0, ch: "T" });

  await reload(page);

  await expectViewport(page, { topRow: 145, visibleRows: 14 });
  await expectCursor(page, { screenRow: 158, screenCol: 0, ch: "T" });
});

test("a reload opens the Viewport at the stored top ScreenRow (§12.1)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: WIDE_WINDOW });

  await page.keyboard.press("G");
  await page.keyboard.press("z");
  await page.keyboard.press("t");
  await expectViewport(page, { topRow: 147 });

  await reload(page);

  await expectViewport(page, { topRow: 147 });
  await expectCursor(page, { screenRow: 158, screenCol: 0, ch: "T" });
});

test("a load pulls the Viewport up to reveal a Cursor the stored top hides (§10.5, §12.1)", async ({
  page,
}) => {
  await boot(page, {
    path: "/long",
    viewport: WIDE_WINDOW,
    stored: {
      top: '{"route":"/long","mdRow":50,"mdCol":0}',
      cursor: '{"mdRow":10,"mdCol":0,"desiredColumn":0}',
    },
  });

  await expectViewport(page, { topRow: 17, visibleRows: 14 });
  await expectCursor(page, { screenRow: 17, screenCol: 0, ch: "E" });
});

test("a load opens at the top when the stored top ScreenRow belongs to another route (§12.1)", async ({
  page,
}) => {
  await boot(page, {
    path: "/long",
    viewport: WIDE_WINDOW,
    stored: { top: '{"route":"/blog","mdRow":60,"mdCol":0}' },
  });

  await expectViewport(page, { topRow: 0 });
});

test("a reload with the Cursor on the first ScreenRow still opens at the top (§12.1, §10.5)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: WIDE_WINDOW });

  await page.keyboard.press("l");
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });

  await reload(page);

  await expectViewport(page, { topRow: 0, totalRows: 161, visibleRows: 14 });
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });
});

test("a reload of a Document that fits the Viewport opens at the top (§12.1, §10.5)", async ({
  page,
}) => {
  await boot(page, { path: "/resume", viewport: TALL_WIDE_WINDOW });

  await page.keyboard.press("G");
  await reload(page);

  await expectViewport(page, { topRow: 0 });
});

async function keydownPrevented(
  page: Page,
  press: { key: string; ctrlKey?: boolean },
) {
  return page.evaluate(({ key, ctrlKey }) => {
    const event = new KeyboardEvent("keydown", {
      key,
      ctrlKey: ctrlKey === true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    return event.defaultPrevented;
  }, press);
}

test("a matched key suppresses the browser's own binding (§12.2)", async ({
  page,
}) => {
  await boot(page);

  expect(await keydownPrevented(page, { key: "d", ctrlKey: true })).toBe(true);
  expect(await keydownPrevented(page, { key: "u", ctrlKey: true })).toBe(true);
});

test("gg moves only once the second g arrives (§12.2)", async ({ page }) => {
  await boot(page);

  await page.keyboard.press("$");
  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 0, screenCol: 22, ch: " " });

  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });
});

test("an unmatched key leaves the Cursor put and drops the pending sequence (§12.2, §13.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("l");
  await page.keyboard.press("3");
  await page.keyboard.press("x");
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });
  await expectStatus(page, "unknown key: x");

  await page.keyboard.press("l");
  await expectCursor(page, { screenRow: 0, screenCol: 2, ch: "[" });
});

test("a count repeats a horizontal and a word motion (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("3");
  await page.keyboard.press("l");
  await expectCursor(page, { screenRow: 0, screenCol: 3, ch: "e" });
  await expectStatus(page, "/   1:4    NORMAL");

  await page.keyboard.press("2");
  await page.keyboard.press("w");
  await expectCursor(page, { screenRow: 0, screenCol: 11, ch: "d" });
  await expectStatus(page, "/   1:12   NORMAL");
});

test("a count repeats a vertical motion (§12.2)", async ({ page }) => {
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  await page.keyboard.press("3");
  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 3, screenCol: 0, ch: "-" });
  await expectStatus(page, "/links  3:1   NORMAL");
});

test("a count repeats Ctrl-D (§12.2)", async ({ page }) => {
  await boot(page, { path: "/long", viewport: WIDE_WINDOW });

  await page.keyboard.press("Control+d");
  await expect.poll(async () => (await cursorPosition(page)).screenRow).toBe(7);

  await page.keyboard.press("2");
  await page.keyboard.press("Control+d");
  await expect
    .poll(async () => (await cursorPosition(page)).screenRow)
    .toBe(21);
});

test("a count repeats Ctrl-F and Ctrl-B (§12.2)", async ({ page }) => {
  await boot(page, { path: "/long", viewport: WIDE_WINDOW });

  await page.keyboard.press("Control+f");
  await expect
    .poll(async () => (await cursorPosition(page)).screenRow)
    .toBe(14);

  await page.keyboard.press("2");
  await page.keyboard.press("Control+f");
  await expect
    .poll(async () => (await cursorPosition(page)).screenRow)
    .toBe(42);

  await page.keyboard.press("Control+b");
  await expect
    .poll(async () => (await cursorPosition(page)).screenRow)
    .toBe(28);

  await page.keyboard.press("2");
  await page.keyboard.press("Control+b");
  await expect.poll(async () => (await cursorPosition(page)).screenRow).toBe(0);
});

test("a count addresses an MdRow with gg and G, clamping past the last row (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("3");
  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });
  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 4, screenCol: 0, ch: "-" });
  await expectStatus(page, "/   3:1    NORMAL");

  await page.keyboard.press("5");
  await page.keyboard.press("G");
  await expectStatus(page, "/   5:1    NORMAL");
  expect(await cursorPosition(page)).toMatchObject({
    screenCol: 0,
    ch: "#",
  });

  await page.keyboard.press("9");
  await page.keyboard.press("9");
  await page.keyboard.press("G");
  await expectStatus(page, "/  66:1    NORMAL");
  expect(await cursorPosition(page)).toMatchObject({
    screenCol: 0,
    ch: "|",
  });
});

test("0 alone stays line-start and absolute targets drop a count (§12.2)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("3");
  await page.keyboard.press("$");
  await expectStatus(page, "/   1:23   NORMAL");

  await page.keyboard.press("0");
  await expect(page.locator("[data-status-pending]")).toHaveText("");
  await expectStatus(page, "/   1:1    NORMAL");

  await page.keyboard.press("G");
  await expectStatus(page, "/  66:1    NORMAL");

  await page.keyboard.press("0");
  await page.keyboard.press("g");
  await page.keyboard.press("g");
  await expectStatus(page, "/   1:1    NORMAL");
});

test("the status row shows the pending key sequence right-aligned and clears it (§13.1)", async ({
  page,
}) => {
  await boot(page);

  const status = page.locator("[data-status]");
  const pending = page.locator("[data-status-pending]");

  await page.keyboard.press("3");
  await expect(pending).toHaveText("3");
  expect(await status.textContent()).toBe("/   1:1    NORMAL3");

  const statusBox = await status.boundingBox();
  const pendingBox = await pending.boundingBox();
  expect(statusBox).not.toBeNull();
  expect(pendingBox).not.toBeNull();
  if (statusBox === null || pendingBox === null) return;
  expect(pendingBox.x + pendingBox.width).toBeCloseTo(
    statusBox.x + statusBox.width,
    0,
  );

  await page.keyboard.press("g");
  await expect(pending).toHaveText("3g");

  await page.keyboard.press("g");
  await expect(pending).toHaveText("");
  await expectStatus(page, "/   3:1    NORMAL");

  await page.keyboard.press("3");
  await page.keyboard.press("x");
  await expect(pending).toHaveText("");
  await expectStatus(page, "unknown key: x");
});

test("an unmatched key shows unknown key: <key> in place of the status row (§13.2, §13.3, §13.4)", async ({
  page,
}) => {
  await boot(page, { colorScheme: "dark" });

  await page.keyboard.press("Shift");
  await page.keyboard.press("Control");
  await expectStatus(page, "/   1:1    NORMAL");

  await page.keyboard.press("x");

  await expectStatus(page, "unknown key: x");
  expect(await page.locator("[data-status]").getAttribute("data-group")).toBe(
    "StatusLine",
  );
  await expectDarkStatusPalette(page);
});

test("the next keypress clears the message and is still processed (§13.3)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("q");
  await expectStatus(page, "unknown key: q");

  await page.keyboard.press("Shift");
  expect(await page.locator("[data-status]").textContent()).toBe(
    "unknown key: q",
  );

  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");
  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });

  await page.keyboard.press("g");
  await page.keyboard.press("x");
  await expectStatus(page, "unknown key: x");

  await page.keyboard.press("y");
  await expectStatus(page, "unknown key: y");
});

const OVERSCAN = 4;

async function renderedRowIndices(page: Page): Promise<number[]> {
  return page
    .locator("[data-grid-scroll] [data-row]")
    .evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-row"))));
}

test("windows Rows: the visible ones plus an overscan of 4 (§11.2)", async ({
  page,
}) => {
  await boot(page);

  expect(await viewport(page)).toEqual({
    topRow: 0,
    visibleRows: 6,
    totalRows: 243,
    cols: 23,
  });
  const indices = await renderedRowIndices(page);

  expect(indices).toEqual(
    Array.from({ length: 6 + OVERSCAN }, (_, index) => index),
  );
});

test("the wheel reaches the last Row of a long document, still windowed (§11.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  expect(await viewport(page)).toEqual({
    topRow: 0,
    visibleRows: 6,
    totalRows: 262,
    cols: 22,
  });
  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, 100000);

  await expectViewport(page, { topRow: 256 });
  await expect
    .poll(async () => (await renderedRowIndices(page)).at(-1))
    .toBe(261);
  await expect(page.locator('[data-row="261"]')).toBeVisible();

  const indices = await renderedRowIndices(page);
  expect(indices.length).toBeLessThanOrEqual(6 + OVERSCAN * 2 + 1);
});

async function expectCursorRowVisible(page: Page) {
  await expect
    .poll(async () => {
      const cursor = await cursorPosition(page);
      const { topRow, visibleRows } = await viewport(page);
      return (
        cursor.screenRow >= topRow && cursor.screenRow < topRow + visibleRows
      );
    })
    .toBe(true);
}

async function expectCursorRowAtViewBottom(page: Page) {
  await expect
    .poll(async () => {
      const cursor = await cursorPosition(page);
      const { topRow, visibleRows } = await viewport(page);
      return cursor.screenRow === topRow + visibleRows - 1;
    })
    .toBe(true);
}

test("j on the bottom Row scrolls by exactly one Row to reveal the Cursor (§11.4)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { visibleRows, totalRows } = await viewport(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);

  for (let index = 0; index < visibleRows - 1; index++) {
    await page.keyboard.press("j");
  }

  expect(await cursorPosition(page)).toMatchObject({
    screenRow: visibleRows - 1,
  });
  expect((await viewport(page)).topRow).toBe(0);

  await page.keyboard.press("j");

  expect(await cursorPosition(page)).toMatchObject({ screenRow: visibleRows });
  await expectViewport(page, { topRow: 1 });
  await expectCursorRowVisible(page);
  await expectCursorRowAtViewBottom(page);
});

test("G scrolls the Cursor's Row into view with the minimum scroll, and gg scrolls back (§11.4)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { totalRows, visibleRows } = await viewport(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);

  await page.keyboard.press("G");

  const landed = await cursorPosition(page);
  expect(landed.screenRow).toBeGreaterThan(visibleRows);
  await expectScrolled(page);
  await expectCursorRowVisible(page);
  await expectCursorRowAtViewBottom(page);

  await page.keyboard.press("g");
  await page.keyboard.press("g");

  expect(await cursorPosition(page)).toMatchObject({ screenRow: 0 });
  await expectViewport(page, { topRow: 0 });
  await expectCursorRowVisible(page);
});

test("k on the top Row scrolls by one Row back (§11.4)", async ({ page }) => {
  await boot(page, { path: "/long" });

  const { visibleRows } = await viewport(page);
  await page.keyboard.press("G");
  await expectScrolled(page);
  await expectCursorRowAtViewBottom(page);
  const revealed = (await viewport(page)).topRow;

  for (let index = 0; index < visibleRows - 1; index++) {
    await page.keyboard.press("k");
  }
  expect((await viewport(page)).topRow).toBe(revealed);

  await page.keyboard.press("k");

  await expectViewport(page, { topRow: revealed - 1 });
  await expectCursorRowVisible(page);
});

test("sideways motions never scroll (§11.4)", async ({ page }) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("G");
  await expectScrolled(page);
  await expectCursorRowAtViewBottom(page);
  const revealed = (await viewport(page)).topRow;

  for (const key of ["l", "l", "h", "$", "^"]) {
    await page.keyboard.press(key);
  }

  expect((await viewport(page)).topRow).toBe(revealed);
  await expectCursorRowVisible(page);
});

test("Ctrl-D and Ctrl-U scroll the Cursor's Row into view (§11.4, §12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("Control+d");
  await expectCursorRowVisible(page);

  await page.keyboard.press("Control+d");
  await page.keyboard.press("Control+d");

  await expectScrolled(page);
  await expectCursorRowVisible(page);
  const scrolled = (await viewport(page)).topRow;

  await page.keyboard.press("Control+u");
  await page.keyboard.press("Control+u");
  await page.keyboard.press("Control+u");

  await expect
    .poll(async () => (await viewport(page)).topRow)
    .toBeLessThan(scrolled);
  await expectCursorRowVisible(page);
});

test("Ctrl-F and Ctrl-B scroll the Cursor's Row into view (§11.4, §12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  const { visibleRows } = await viewport(page);

  await page.keyboard.press("Control+f");

  await expect
    .poll(async () => (await cursorPosition(page)).screenRow)
    .toBe(visibleRows);
  await expectViewport(page, { topRow: 1 });
  await expectCursorRowVisible(page);

  await page.keyboard.press("Control+b");

  await expect.poll(async () => (await cursorPosition(page)).screenRow).toBe(0);
  await expectViewport(page, { topRow: 0 });
  await expectCursorRowVisible(page);
});

test("Space and Backspace alias Ctrl-F and Ctrl-B (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  const { visibleRows } = await viewport(page);

  await page.keyboard.press("Space");
  await expect
    .poll(async () => (await cursorPosition(page)).screenRow)
    .toBe(visibleRows);
  await expectViewport(page, { topRow: 1 });

  await page.keyboard.press("Backspace");
  await expect.poll(async () => (await cursorPosition(page)).screenRow).toBe(0);
  await expectViewport(page, { topRow: 0 });
});

test("zt, zz and zb scroll the Cursor's ScreenRow to the top, centre and bottom, and drop a count (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  const { totalRows, visibleRows } = await viewport(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 10);

  for (let index = 0; index < 10; index++) {
    await page.keyboard.press("j");
  }
  const scrolled = await cursorPosition(page);
  expect(scrolled.screenRow).toBe(10);

  await page.keyboard.press("z");
  await page.keyboard.press("t");
  await expectViewport(page, { topRow: 10 });
  expect(await cursorPosition(page)).toEqual(scrolled);

  await page.keyboard.press("z");
  await page.keyboard.press("z");
  await expectViewport(page, { topRow: 7 });
  expect(await cursorPosition(page)).toEqual(scrolled);

  await page.keyboard.press("z");
  await page.keyboard.press("b");
  await expectViewport(page, { topRow: 5 });
  expect(await cursorPosition(page)).toEqual(scrolled);

  await page.keyboard.press("3");
  await page.keyboard.press("z");
  await page.keyboard.press("t");
  await expectViewport(page, { topRow: 10 });
  expect(await cursorPosition(page)).toEqual(scrolled);

  await page.keyboard.press("G");
  await page.keyboard.press("9");
  await page.keyboard.press("9");
  await page.keyboard.press("j");
  const last = await cursorPosition(page);
  await page.keyboard.press("z");
  await page.keyboard.press("t");
  await expectViewport(page, { topRow: totalRows - visibleRows });
  expect(await cursorPosition(page)).toEqual(last);
});

test("z<CR>, z. and z- scroll and land on the first non-blank cell of the ScreenRow, resetting the desired column (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  const { visibleRows } = await viewport(page);

  await page.keyboard.press("3");
  await page.keyboard.press("1");
  await page.keyboard.press("G");
  const row = 91;
  await expectCursor(page, { screenRow: row, screenCol: 2, ch: "c" });

  await page.keyboard.press("l");
  await page.keyboard.press("l");
  await page.keyboard.press("z");
  await page.keyboard.press("Enter");
  await expectViewport(page, { topRow: row });
  await expectCursor(page, { screenRow: row, screenCol: 2, ch: "c" });

  await page.keyboard.press("l");
  await page.keyboard.press("l");
  await page.keyboard.press("z");
  await page.keyboard.press(".");
  await expectViewport(page, { topRow: row - Math.floor(visibleRows / 2) });
  await expectCursor(page, { screenRow: row, screenCol: 2, ch: "c" });

  await page.keyboard.press("l");
  await page.keyboard.press("l");
  await page.keyboard.press("z");
  await page.keyboard.press("-");
  await expectViewport(page, { topRow: row - (visibleRows - 1) });
  await expectCursor(page, { screenRow: row, screenCol: 2, ch: "c" });
});

test("H, M and L jump within the viewport and drop a count (§12.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("Control+f");
  await expectViewport(page, { topRow: 1 });

  await page.keyboard.press("3");
  await page.keyboard.press("H");
  await expectCursor(page, { screenRow: 1, screenCol: 0, ch: "·" });
  await expectViewport(page, { topRow: 1 });

  await page.keyboard.press("M");
  await expectCursor(page, { screenRow: 4, screenCol: 0, ch: "-" });
  await expectViewport(page, { topRow: 1 });

  await page.keyboard.press("L");
  await expectCursor(page, { screenRow: 6, screenCol: 0, ch: "#" });
  await expectViewport(page, { topRow: 1 });
});

test("a scroll that ends between Rows snaps to one and clamps the Cursor into the viewport (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { totalRows, visibleRows } = await viewport(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });

  await wheelRows(page, 2.25);

  await expectViewport(page, { topRow: 2 });
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });
});

test("a settled scroll leaves the Cursor where it is while it stays visible (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });

  await wheelRows(page, 1.25);

  await expectViewport(page, { topRow: 1 });
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });

  await wheelRows(page, -1.25);

  await expectViewport(page, { topRow: 0 });
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });
});

test("a settled scroll clamps the Cursor to the bottom visible Row when it scrolls past it (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { visibleRows } = await viewport(page);

  await wheelRows(page, 2.25);
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });

  for (let index = 0; index < visibleRows - 1; index++) {
    await page.keyboard.press("j");
  }
  expect(await cursorPosition(page)).toMatchObject({
    screenRow: visibleRows + 1,
  });

  await wheelRows(page, -1.25);

  await expectViewport(page, { topRow: 1 });
  await expect
    .poll(async () => cursorPosition(page))
    .toMatchObject({ screenRow: visibleRows, screenCol: 0 });
});

test("a settled scroll clamps the Cursor into the viewport at its desired column (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("$");
  await expectCursor(page, { screenRow: 0, screenCol: 20, ch: " " });

  await wheelRows(page, 1.25);

  await expectViewport(page, { topRow: 1 });
  await expectCursor(page, { screenRow: 1, screenCol: 20, ch: "·" });

  await page.keyboard.press("k");
  await expectCursor(page, { screenRow: 0, screenCol: 20, ch: " " });
});

async function scrollRows(page: Page, rows: number) {
  const offset = await pixelsForRows(page, rows);

  await page.locator("[data-grid-scroll]").evaluate(async (scroll, offset) => {
    scroll.scrollTop = offset;
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        resolve(null);
      });
    });
  }, offset);
}

test("the idle debounce settles a scroll whose scrollend never reaches the container (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await page.evaluate(() => {
    window.addEventListener(
      "scrollend",
      (event) => event.stopPropagation(),
      true,
    );
  });

  await scrollRows(page, 2.25);

  await expectViewport(page, { topRow: 2 });
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });
});

async function keyMidScroll(
  page: Page,
  options: { rows: number; key: string },
) {
  const offset = await pixelsForRows(page, options.rows);

  await page.locator("[data-grid-scroll]").evaluate(
    async (scroll, options) => {
      const ended = new Promise<void>((resolve) => {
        scroll.addEventListener("scrollend", () => resolve(), { once: true });
      });

      scroll.scrollTop = options.offset;
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: options.key,
          cancelable: true,
        }),
      );
      await ended;
    },
    { offset, key: options.key },
  );
}

test("a key pressed mid-scroll settles first, then the motion applies (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await keyMidScroll(page, { rows: 1.4, key: "j" });

  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });
  await expectViewport(page, { topRow: 1 });
});

async function paragraphRows(page: Page) {
  return rowCellTexts(page, '[data-grid-scroll] [data-row][data-line="6"]');
}

async function paragraphText(page: Page) {
  return (await paragraphRows(page)).map((row) => row.trimEnd()).join(" ");
}

async function expectRowWidths(page: Page, cols: number) {
  const widths = await page
    .locator("[data-grid-scroll] [data-row]")
    .evaluateAll((els) =>
      els.map((el) => el.querySelectorAll("span[data-group]").length),
    );

  expect(new Set(widths)).toEqual(new Set([cols]));
}

test("a viewport width change re-wraps every ScreenRow, and widening wraps back (§10.3, §10.4)", async ({
  page,
}) => {
  await boot(page, { viewport: TALL_NARROW_WINDOW });

  const narrowRows = await paragraphRows(page);

  await page.setViewportSize(WIDE_WINDOW);
  await expect
    .poll(async () => (await viewport(page)).cols)
    .toBeGreaterThan(23);

  const { cols: wideCols } = await viewport(page);
  const wideRows = await paragraphRows(page);

  expect(wideCols).toBe(53);
  expect(wideRows.length).toBeLessThan(narrowRows.length);
  expect(await paragraphText(page)).toBe(PARAGRAPH);
  await expectRowWidths(page, 53);

  const heading = page.locator('[data-row][data-line="4"]');
  expect(await heading.count()).toBe(1);
  expect(await rowCellTexts(page, '[data-row][data-line="4"]')).toEqual([
    "# Hey there".padEnd(53, " "),
  ]);

  await page.setViewportSize(TALL_NARROW_WINDOW);
  await expectViewport(page, { cols: 23 });

  expect(await paragraphRows(page)).toEqual(narrowRows);
  await expectRowWidths(page, 23);
});

test("a shorter viewport resizes the window without re-wrapping (§10.3)", async ({
  page,
}) => {
  await boot(page);

  const before = await viewport(page);
  const beforeRows = await paragraphRows(page);
  const beforeHeight = await rowHeight(page);

  await page.setViewportSize({ width: 360, height: 200 });

  await expect
    .poll(async () => (await viewport(page)).visibleRows)
    .toBeLessThan(before.visibleRows);

  const after = await viewport(page);

  expect(after.totalRows).toBe(before.totalRows);
  expect(after.cols).toBe(before.cols);
  expect(await rowHeight(page)).toBe(beforeHeight);
  const afterRows = await paragraphRows(page);
  expect(afterRows).toEqual(beforeRows.slice(0, afterRows.length));
});

test("rapid resizes settle on the last viewport size (§10.4)", async ({
  page,
}) => {
  await boot(page);

  for (const width of [340, 330, 350, 320]) {
    await page.setViewportSize({ width, height: 480 });
  }

  await expectViewport(page, { cols: 20 });

  await expectRowWidths(page, 20);
  expect(await paragraphText(page)).toBe(PARAGRAPH);
});

async function expectCursorAnchoredAcrossResize(page: Page) {
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 158, screenCol: 0, ch: "T" });
  await expectViewport(page, { cols: 52, topRow: 145, totalRows: 161 });
  await expectStatus(page, "/long  109:1    NORMAL");

  await page.setViewportSize(NARROW_WINDOW);

  // 254 is the Cursor's new Row, so 249 is the least the view can scroll.
  await expectViewport(page, {
    cols: 22,
    visibleRows: 6,
    totalRows: 262,
    topRow: 249,
  });
  await expectCursor(page, { screenRow: 254, screenCol: 0, ch: "T" });
  await expectStatus(page, "/long  109:1    NORMAL");
}

test("a reflow keeps the Cursor's logical position and scrolls its new Row minimally back into view (§10.5)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: WIDE_WINDOW });

  await expectCursorAnchoredAcrossResize(page);
});

test("a reflow gives the Cursor its new screen column as the desired column (§10.5)", async ({
  page,
}) => {
  await boot(page, { viewport: WIDE_WINDOW });

  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await page.keyboard.press("$");
  await expectCursor(page, { screenRow: 7, screenCol: 52, ch: " " });

  await page.setViewportSize(NARROW_WINDOW);

  await expectCursor(page, { screenRow: 10, screenCol: 15, ch: " " });
  await expectStatus(page, "/   7:53   NORMAL");
  expect((await storedState(page)).cursor).toBe(
    '{"mdRow":6,"mdCol":52,"desiredColumn":15}',
  );

  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 11, screenCol: 13, ch: " " });
  await expectStatus(page, "/   7:71   NORMAL");
});

test("a reflow keeps the Cursor anchored in a deviceScaleFactor 2 context (§10.1, §10.5, §19.2)", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: WIDE_WINDOW,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await boot(page, { path: "/long" });

  expect(await page.evaluate(() => window.devicePixelRatio)).toBe(2);
  await expectCursorAnchoredAcrossResize(page);

  // The cell is measured in CSS pixels whatever the device scale factor.
  const cell = await page
    .locator("[data-row] span[data-group]")
    .first()
    .boundingBox();
  expect(cell).not.toBeNull();
  if (cell === null) return;
  expect({ width: cell.width, height: cell.height }).toEqual({
    width: 12,
    height: 30,
  });

  await context.close();
});

async function cellBox(page: Page, options: { row: number; col: number }) {
  const box = await page
    .locator(`[data-row="${String(options.row)}"] span[data-group]`)
    .nth(options.col)
    .boundingBox();
  expect(box).not.toBeNull();
  return box;
}

async function clickCellAt(page: Page, options: { row: number; col: number }) {
  const box = await cellBox(page, options);
  if (box === null) return;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function tapCellAt(page: Page, options: { row: number; col: number }) {
  const box = await cellBox(page, options);
  if (box === null) return;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

interface CellStyle {
  textDecorationLine: string;
  cursor: string;
}

async function pointAtCell(
  page: Page,
  options: { row: number; col: number },
): Promise<void> {
  const box = await cellBox(page, options);
  if (box === null) throw new Error("the cell is not rendered");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

async function cellStyles(page: Page, selector: string): Promise<CellStyle[]> {
  return page.locator(selector).evaluateAll((cells) =>
    cells.map((cell) => {
      const style = getComputedStyle(cell);
      return {
        textDecorationLine: style.textDecorationLine,
        cursor: style.cursor,
      };
    }),
  );
}

async function cellStyle(
  page: Page,
  options: { row: number; col: number },
): Promise<CellStyle> {
  const style = (
    await cellStyles(
      page,
      `[data-row="${String(options.row)}"] span[data-group]`,
    )
  )[options.col];
  if (style === undefined) throw new Error("the row has no such cell");

  return style;
}

async function underlinedCols(page: Page, row: number): Promise<number[]> {
  const styles = await cellStyles(
    page,
    `[data-row="${String(row)}"] span[data-group]`,
  );

  return styles.flatMap((style, col) =>
    style.textDecorationLine === "underline" ? [col] : [],
  );
}

async function clickMidScroll(
  page: Page,
  options: { rows: number; col: number },
) {
  const cell = await cellBox(page, { row: 0, col: options.col });
  if (cell === null) return;
  const height = await rowHeight(page);

  await page.locator("[data-grid-scroll]").evaluate(
    (scroll, options) => {
      const rect = scroll.getBoundingClientRect();
      scroll.scrollTop = options.offset;
      const init = {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: rect.left + options.cellW / 2,
        clientY: rect.top + options.cellY,
      };
      scroll.dispatchEvent(new MouseEvent("mousedown", init));
      scroll.dispatchEvent(new MouseEvent("click", init));
    },
    {
      offset: height * options.rows,
      cellW: cell.width,
      cellY: height * 0.7,
    },
  );
}

test("a click on a Cell moves the Cursor there and sets the desired column (§17)", async ({
  page,
}) => {
  await boot(page, { viewport: WIDE_WINDOW });

  await clickCellAt(page, { row: 0, col: 21 });
  await expectCursor(page, { screenRow: 0, screenCol: 21, ch: "·" });
  await expectStatus(page, "/   1:22   NORMAL");

  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 1, screenCol: 12, ch: ")" });

  await clickCellAt(page, { row: 0, col: 41 });
  await expectCursor(page, { screenRow: 0, screenCol: 41, ch: "·" });
  await expectStatus(page, "/   1:42   NORMAL");
});

test("a click on a filler Cell clamps to the Row's last Char and sets the desired column to the clicked screen column (§17)", async ({
  page,
}) => {
  await boot(page, { viewport: WIDE_WINDOW });

  await clickCellAt(page, { row: 0, col: 50 });

  await expectCursor(page, { screenRow: 0, screenCol: 42, ch: " " });
  await expectStatus(page, "/   1:43   NORMAL");

  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 1, screenCol: 12, ch: ")" });

  await page.keyboard.press("j");
  expect(await cursorPosition(page)).toMatchObject({
    screenRow: 2,
    screenCol: 0,
  });
});

test("a click on an internal link Cell follows the link in the same tab (§17, §14.3)", async ({
  page,
  context,
}) => {
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  const navigated = page.waitForURL((url) => url.pathname === "/");
  await clickCellAt(page, { row: 7, col: 1 });
  await navigated;

  expect(new URL(page.url()).pathname).toBe("/");
  expect(context.pages().length).toBe(1);
});

test("a click on an external link Cell opens a new tab without an opener and leaves the Cursor on the clicked Cell (§17, §14.3)", async ({
  page,
  context,
}) => {
  await context.route("https://example.com/**", (route) =>
    route.fulfill({ body: "external" }),
  );
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  const popupPromise = page.waitForEvent("popup");
  await clickCellAt(page, { row: 9, col: 5 });
  const popup = await popupPromise;

  expect(popup.url()).toBe("https://example.com/");
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  expect(new URL(page.url()).pathname).toBe("/links");
  await expectCursor(page, { screenRow: 9, screenCol: 5, ch: "p" });
  await expectStatus(page, "/links  9:6   NORMAL");

  await page.keyboard.press("k");
  await page.keyboard.press("j");
  await expectCursor(page, { screenRow: 9, screenCol: 5, ch: "p" });
});

test("a click on a filler Cell of a link Row clamps to its last Char instead of following the link (§17)", async ({
  page,
}) => {
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  await clickCellAt(page, { row: 7, col: 20 });

  await expectCursor(page, { screenRow: 7, screenCol: 15, ch: ")" });
});

test("a click on the status row or outside the grid does nothing (§17)", async ({
  page,
}) => {
  await boot(page);

  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");

  await page.locator("[data-status]").click();
  await page.mouse.click(5, 5);

  await expectCursor(page, { screenRow: 0, screenCol: 1, ch: "*" });
  await expectStatus(page, "/   1:2    NORMAL");
});

test("a click that arrives mid-scroll settles the scroll first, then applies to the Cell under the pointer (§17)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await clickMidScroll(page, { rows: 2.4, col: 0 });

  await expectViewport(page, { topRow: 2 });
  await expectCursor(page, { screenRow: 2, screenCol: 0, ch: "[" });
});

test("a click clears a pending key sequence (§17)", async ({ page }) => {
  await boot(page);

  await page.keyboard.press("l");
  await page.keyboard.press("g");

  await clickCellAt(page, { row: 0, col: 21 });
  await page.keyboard.press("g");

  await expectCursor(page, { screenRow: 0, screenCol: 21, ch: "·" });

  await page.keyboard.press("g");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });
});

test("text selection is disabled and drag, right click and middle click do not move the Cursor (§17)", async ({
  page,
}) => {
  await boot(page);

  expect(
    await page
      .locator("[data-grid]")
      .evaluate((el) => getComputedStyle(el).userSelect),
  ).toBe("none");

  const from = await cellBox(page, { row: 2, col: 5 });
  const to = await cellBox(page, { row: 2, col: 12 });
  if (from === null || to === null) return;

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2);
  await page.mouse.up();

  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });

  const target = await cellBox(page, { row: 2, col: 5 });
  if (target === null) return;

  await page.mouse.click(
    target.x + target.width / 2,
    target.y + target.height / 2,
    {
      button: "right",
    },
  );
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });

  await page.mouse.click(
    target.x + target.width / 2,
    target.y + target.height / 2,
    {
      button: "middle",
    },
  );
  await expectCursor(page, { screenRow: 0, screenCol: 0, ch: "*" });
});

test("hovering a Link run underlines the whole run and shows cursor: pointer (§17)", async ({
  page,
}) => {
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  await pointAtCell(page, { row: 9, col: 3 });

  await expect
    .poll(() => underlinedCols(page, 9))
    .toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
      21, 22, 23, 24, 25, 26, 27, 28, 29,
    ]);
  await expect
    .poll(() => cellStyle(page, { row: 9, col: 3 }))
    .toEqual({ textDecorationLine: "underline", cursor: "pointer" });
  await expect
    .poll(() => cellStyle(page, { row: 5, col: 0 }))
    .toEqual({ textDecorationLine: "none", cursor: "auto" });
  await expect.poll(() => underlinedCols(page, 5)).toEqual([]);

  await recordGridMutations(page);
  await pointAtCell(page, { row: 9, col: 10 });
  expect(await gridMutationCount(page)).toBe(0);

  await pointAtCell(page, { row: 5, col: 0 });
  expect(await gridMutationCount(page)).toBeGreaterThan(0);

  await expect.poll(() => underlinedCols(page, 9)).toEqual([]);
  await expect
    .poll(() => cellStyle(page, { row: 9, col: 3 }))
    .toEqual({ textDecorationLine: "none", cursor: "auto" });
});

test("the Cursor sitting in a Link run underlines the whole run and shows cursor: pointer (§17, §12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 7, screenCol: 0, ch: "[" });

  await expect
    .poll(() => underlinedCols(page, 7))
    .toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  await expect
    .poll(() => cellStyle(page, { row: 7, col: 0 }))
    .toEqual({ textDecorationLine: "underline", cursor: "pointer" });
  await expect
    .poll(() => cellStyle(page, { row: 5, col: 0 }))
    .toEqual({ textDecorationLine: "none", cursor: "auto" });

  await page.keyboard.press("k");
  await expectCursor(page, { screenRow: 6, screenCol: 0, ch: " " });

  await expect.poll(() => underlinedCols(page, 7)).toEqual([]);
});

test("the Cursor's Link run and the hovered Link run both underline (§17)", async ({
  page,
}) => {
  await boot(page, { path: "/links", viewport: WIDE_WINDOW });

  await page.keyboard.press("7");
  await page.keyboard.press("G");
  await expectCursor(page, { screenRow: 7, screenCol: 0, ch: "[" });

  await pointAtCell(page, { row: 9, col: 5 });

  await expect
    .poll(() => underlinedCols(page, 9))
    .toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
      21, 22, 23, 24, 25, 26, 27, 28, 29,
    ]);
  await expect
    .poll(() => underlinedCols(page, 7))
    .toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
});

test("a Link run underlines on every ScreenRow it wrapped onto (§17)", async ({
  page,
}) => {
  await boot(page, { path: "/links", viewport: { width: 360, height: 600 } });

  await pointAtCell(page, { row: 11, col: 2 });

  await expect.poll(() => underlinedCols(page, 11)).toEqual([0, 1, 2, 3, 4, 5]);
  await expect
    .poll(() => underlinedCols(page, 10))
    .toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
      21, 22, 23,
    ]);
  await expect.poll(() => underlinedCols(page, 5)).toEqual([]);
});

test.describe("on a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("no Cell carries a cursor marker, no ScreenRow a cursorline, and the grid states no cursor position (§12.3, §12.4)", async ({
    page,
  }) => {
    await boot(page, { colorScheme: "dark" });

    await expect(page.locator("[data-cursor]")).toHaveCount(0);
    await expect(page.locator("[data-cursorline]")).toHaveCount(0);
    expect(
      await page.locator("[data-grid]").evaluate((el) => ({
        row: el.getAttribute("data-cursor-row"),
        col: el.getAttribute("data-cursor-col"),
        ch: el.getAttribute("data-cursor-ch"),
      })),
    ).toEqual({ row: null, col: null, ch: null });
    await expectStatus(page, "/");
  });

  test("every key is inert: no motion, no theme toggle, no notice (§12.4)", async ({
    page,
  }) => {
    await boot(page, {
      path: "/long",
      colorScheme: "dark",
      stored: { noticeSeen: false },
    });

    for (const key of ["j", "l", "t", "?", "w", "G", "Control+d"]) {
      await page.keyboard.press(key);
    }
    await pressGt(page);

    await expect(page.locator("[data-notice]")).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expectStatus(page, "/long");
    await expect(page.locator("[data-cursor]")).toHaveCount(0);
    expect(await storedState(page)).toEqual({
      theme: null,
      noticeSeen: null,
      cursor: null,
      top: null,
    });
  });

  test("a stored cursor neither anchors the Viewport on reload nor paints a cursor (§12.1, §12.4)", async ({
    page,
  }) => {
    await boot(page, {
      path: "/long",
      viewport: WIDE_WINDOW,
      stored: {
        cursor: '{"mdRow":30,"mdCol":0,"desiredColumn":0}',
        top: '{"route":"/long","mdRow":30,"mdCol":0}',
      },
    });

    await wheelRows(page, 40);
    await expectScrolled(page);

    await reload(page);

    await expectViewport(page, { topRow: 0 });
    await expect(page.locator("[data-cursor]")).toHaveCount(0);
    expect((await storedState(page)).top).toBe(
      '{"route":"/long","mdRow":30,"mdCol":0}',
    );
  });

  test("taps do not move or persist a cursor, and a tap on a link Cell still follows the link (§12.4)", async ({
    page,
  }) => {
    await boot(page, { path: "/links", viewport: WIDE_WINDOW });

    await tapCellAt(page, { row: 5, col: 2 });
    await expectStatus(page, "/links");
    await expect(page.locator("[data-cursor]")).toHaveCount(0);

    const navigated = page.waitForURL((url) => url.pathname === "/");
    await tapCellAt(page, { row: 7, col: 1 });
    await navigated;

    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.locator("[data-cursor]")).toHaveCount(0);
    expect(await storedState(page)).toEqual({
      theme: null,
      noticeSeen: "true",
      cursor: null,
      top: null,
    });
  });

  test("a Link run never underlines and never shows cursor: pointer (§17, §12.4)", async ({
    page,
  }) => {
    await boot(page, { path: "/links", viewport: WIDE_WINDOW });

    await pointAtCell(page, { row: 2, col: 3 });

    await expect.poll(() => underlinedCols(page, 2)).toEqual([]);
    await expect
      .poll(() => cellStyle(page, { row: 2, col: 3 }))
      .toEqual({ textDecorationLine: "none", cursor: "auto" });
  });

  test("a tap on a link follows it and leaves nothing underlined (§17, §12.4)", async ({
    page,
  }) => {
    await boot(page, { path: "/links", viewport: WIDE_WINDOW });

    const navigated = page.waitForURL((url) => url.pathname === "/");
    await tapCellAt(page, { row: 7, col: 1 });
    await navigated;
    await expect(page.locator("[data-app-ready]")).toBeVisible();

    await expect
      .poll(() => page.locator("[data-link]").count())
      .toBeGreaterThan(0);
    const linkStyles = await cellStyles(page, "[data-link]");
    expect(linkStyles).toEqual(
      linkStyles.map(() => ({ textDecorationLine: "none", cursor: "auto" })),
    );
  });
});
