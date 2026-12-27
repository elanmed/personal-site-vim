import { expect, test, type Page } from "@playwright/test";
import { boot, expectStatus, reload } from "#e2e/helpers.ts";

test.use({ viewport: { width: 360, height: 240 } });

const PARAGRAPH =
  "A markdown-backed personal site that renders each document as a grid of character cells, navigated with vim normal-mode keys.";

test.beforeEach(async ({ page }) => {
  await boot(page);
  await expect(
    page.locator("[data-grid-scroll] [data-row]").first(),
  ).toBeVisible();
});

test("paints each MdRow as ScreenRows of ScreenCells, every ScreenRow exactly cols ScreenCells (§10.1–10.2, §11.1)", async ({
  page,
}) => {
  const cols = await screenCols(page);

  expect(cols).toBe(await fittedCols(page));
  await expectRowWidths(page, cols);

  const heading = page.locator('[data-row][data-line="0"]');
  await expect(heading).toHaveCount(1);
  expect(await heading.textContent()).toBe("# Personal site".padEnd(cols, " "));
});

test("an empty MdRow is one blank MdRow (§10.2)", async ({ page }) => {
  const blank = page.locator('[data-row][data-line="1"]');

  await expect(blank).toHaveCount(1);
  expect((await blank.textContent())?.trim()).toBe("");
});

test("a paragraph wraps greedily with no prefix and loses no chars (§10.2)", async ({
  page,
}) => {
  const wrapped = page.locator('[data-row][data-line="2"]');

  await expect.poll(async () => wrapped.count()).toBeGreaterThan(1);

  const texts = await wrapped.evaluateAll((els) =>
    els.map((el) => el.textContent),
  );

  for (const text of texts.slice(1)) {
    expect(text.startsWith(" ")).toBe(false);
  }
  expect(texts.map((text) => text.trimEnd()).join(" ")).toBe(PARAGRAPH);
});

test("re-measures cellH once the grid font has loaded (§10.1)", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);

  const probeHeight = await page
    .locator('[aria-hidden="true"]')
    .evaluate((el) => el.getBoundingClientRect().height);
  const rows = page.locator("[data-row]");
  const first = await rows
    .nth(0)
    .evaluate((el) => el.getBoundingClientRect().top);
  const second = await rows
    .nth(1)
    .evaluate((el) => el.getBoundingClientRect().top);

  expect(second - first).toBe(probeHeight + 8);
});

test("each Cell is padded beyond the font box with the char centred (§10.1)", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);

  const probe = await page
    .locator('[aria-hidden="true"]')
    .evaluate((el) => el.getBoundingClientRect());
  const metrics = await page
    .locator("[data-row] span")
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

  expect(metrics.height).toBe(probe.height + 8);
  expect(metrics.width).toBe(probe.width / "AAAAAAAAAA".length + 1);
  expect(metrics.textCentreY).toBeCloseTo(metrics.cellCentreY, 0);
  expect(metrics.textCentreX).toBeCloseTo(metrics.cellCentreX, 0);
});

test("the status row sits below the scroll container and never scrolls (§11.2)", async ({
  page,
}) => {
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
  expect(await gridScrollOffset(page)).toBeGreaterThan(0);

  const afterBox = await status.boundingBox();
  expect(afterBox?.y).toBeCloseTo(statusBox.y, 0);
});

test("the status row reads the route, 1-based logical position and mode in the StatusLine group (§13.1, §13.4, §15.2)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page);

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
  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");

  await page.keyboard.press("$");
  await expectStatus(page, "/   1:15   NORMAL");

  await page.keyboard.press("h");
  await expectStatus(page, "/   1:14   NORMAL");

  await page.keyboard.press("^");
  await expectStatus(page, "/   1:1    NORMAL");

  await page.keyboard.press("w");
  await expectStatus(page, "/   1:3    NORMAL");

  await page.keyboard.press("j");
  await expectStatus(page, "/   2:1    NORMAL");

  await page.keyboard.press("k");
  await expectStatus(page, "/   1:3    NORMAL");

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await expectStatus(page, "/   3:3    NORMAL");
});

test("the status row shows the route of the current document (§13.1)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  await expect
    .poll(async () => page.locator("[data-status]").textContent())
    .toBe("/long    1:1    NORMAL");

  await boot(page, { path: "/l%6fng" });

  await expect
    .poll(async () => page.locator("[data-status]").textContent())
    .toBe("/long    1:1    NORMAL");
});

test("paints Cells from the dark palette variables keyed by group name (§4.4, §15.2)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 720, height: 480 });
  await boot(page);

  const line = page.locator('[data-row][data-line="0"]');
  const marker = page.locator('[data-group="punctuation.special"]').first();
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

test("paints the Cursor group on the Cursor's Cell in place of the Char's own group (§12.3)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page);

  const painted = page.locator('[data-group="Cursor"]');

  await expect(painted).toHaveCount(1);
  expect(await painted.textContent()).toBe("#");

  const row = page.locator('[data-row="0"]');
  const cells = row.locator("span");

  expect(await cells.nth(0).getAttribute("data-group")).toBe("Cursor");
  expect(await cells.nth(2).getAttribute("data-group")).toBe(
    "markup.heading.1",
  );
  expect(
    await painted.evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(197, 200, 198)");
  expect(await painted.evaluate((el) => getComputedStyle(el).color)).toBe(
    "rgb(29, 31, 33)",
  );
});

async function cursorPosition(page: Page) {
  const position = await page
    .locator('[data-group="Cursor"]')
    .evaluate((el) => {
      const row = el.parentElement;
      if (row === null) return null;
      return {
        row: Number(row.getAttribute("data-row")),
        col: Array.from(row.children).indexOf(el),
        ch: el.textContent,
      };
    });

  expect(position).not.toBeNull();
  if (position === null) return { row: -1, col: -1, ch: "" };

  return position;
}

test("the keymap moves the Cursor across Rows and along the Line (§12.2)", async ({
  page,
}) => {
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });

  await page.keyboard.press("l");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 1, ch: " " });

  await page.keyboard.press("$");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 14, ch: "e" });

  await page.keyboard.press("0");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });

  await page.keyboard.press("j");
  expect(await cursorPosition(page)).toEqual({ row: 1, col: 0, ch: " " });

  await page.keyboard.press("k");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });
});

test("the arrow keys move the Cursor as h j k l (§12.2)", async ({ page }) => {
  await page.keyboard.press("ArrowRight");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 1, ch: " " });

  await page.keyboard.press("ArrowDown");
  expect(await cursorPosition(page)).toEqual({ row: 1, col: 0, ch: " " });

  await page.keyboard.press("ArrowUp");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 1, ch: " " });

  await page.keyboard.press("ArrowLeft");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });
});

test("e repeats from one word's last Cell to the next word's last Cell (§12.2)", async ({
  page,
}) => {
  await page.keyboard.press("e");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 9, ch: "l" });

  await page.keyboard.press("e");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 14, ch: "e" });

  await page.keyboard.press("e");
  expect(await cursorPosition(page)).toEqual({ row: 2, col: 0, ch: "A" });
});

test("the Cursor Cell pulses (§12.3)", async ({ page }) => {
  const animation = await page
    .locator('[data-group="Cursor"]')
    .evaluate((el) => ({
      name: getComputedStyle(el).animationName,
      duration: getComputedStyle(el).animationDuration,
    }));

  expect(animation).toEqual({ name: "cursor-pulse", duration: "1.8s" });
});

test("$ stops at the current ScreenRow's last Cell (§12.2)", async ({
  page,
}) => {
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await page.keyboard.press("$");

  const cols = await page
    .locator('[data-row][data-line="2"]')
    .first()
    .locator("span")
    .count();
  const breakSpace = PARAGRAPH.slice(0, cols).lastIndexOf(" ");

  expect(await cursorPosition(page)).toEqual({
    row: 2,
    col: breakSpace,
    ch: " ",
  });
});

test("0 stops at the current ScreenRow's first Cell (§12.2)", async ({
  page,
}) => {
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  await page.keyboard.press("$");
  await page.keyboard.press("l");
  await page.keyboard.press("l");

  const text = await page.locator('[data-row="3"]').textContent();
  expect(text).not.toBeNull();
  if (text === null) return;

  expect(await cursorPosition(page)).toEqual({
    row: 3,
    col: 1,
    ch: text.charAt(1),
  });

  await page.keyboard.press("0");
  expect(await cursorPosition(page)).toEqual({
    row: 3,
    col: 0,
    ch: text.charAt(0),
  });
});

test("the Cursor is stored in localStorage and restored on refresh", async ({
  page,
}) => {
  await page.keyboard.press("l");
  await page.keyboard.press("l");

  expect(await page.evaluate(() => localStorage.getItem("cursor"))).toBe(
    '{"mdRow":0,"mdCol":2,"desiredColumn":2}',
  );

  await reload(page);

  expect(await cursorPosition(page)).toEqual({ row: 0, col: 2, ch: "P" });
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
  expect(await keydownPrevented(page, { key: "d", ctrlKey: true })).toBe(true);
  expect(await keydownPrevented(page, { key: "u", ctrlKey: true })).toBe(true);
});

test("gg moves only once the second g arrives (§12.2)", async ({ page }) => {
  await page.keyboard.press("$");
  await page.keyboard.press("g");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 14, ch: "e" });

  await page.keyboard.press("g");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });
});

test("an unmatched key leaves the Cursor put and drops the pending key (§12.2, §13.2)", async ({
  page,
}) => {
  await page.keyboard.press("l");
  await page.keyboard.press("5");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 1, ch: " " });

  await page.keyboard.press("l");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 2, ch: "P" });
});

test("an unmatched key shows unknown key: <key> in place of the status row (§13.2, §13.3, §13.4)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await boot(page);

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
  await page.keyboard.press("q");
  await expectStatus(page, "unknown key: q");

  await page.keyboard.press("Shift");
  expect(await page.locator("[data-status]").textContent()).toBe(
    "unknown key: q",
  );

  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 1, ch: " " });

  await page.keyboard.press("g");
  await page.keyboard.press("x");
  await expectStatus(page, "unknown key: x");

  await page.keyboard.press("y");
  await expectStatus(page, "unknown key: y");
});

const OVERSCAN = 4;

async function gridWindow(page: Page) {
  await expect(
    page.locator("[data-grid-scroll] [data-row]").first(),
  ).toBeVisible();

  const indices = await page
    .locator("[data-grid-scroll] [data-row]")
    .evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-row"))));
  const { clientHeight, scrollHeight } = await page
    .locator("[data-grid-scroll]")
    .evaluate((el) => ({
      clientHeight: el.clientHeight,
      scrollHeight: el.scrollHeight,
    }));
  const rowBox = await page.locator("[data-row]").first().boundingBox();
  expect(rowBox).not.toBeNull();
  if (rowBox === null)
    return { indices, cellH: 0, visibleRows: 0, totalRows: 0 };

  const cellH = rowBox.height;

  return {
    indices,
    cellH,
    visibleRows: Math.round(clientHeight / cellH),
    totalRows: Math.round(scrollHeight / cellH),
  };
}

test("windows Rows: the visible ones plus an overscan of 4 (§11.2)", async ({
  page,
}) => {
  const { indices, visibleRows, totalRows } = await gridWindow(page);

  expect(indices).toEqual(
    Array.from({ length: visibleRows + OVERSCAN }, (_, index) => index),
  );
  expect(totalRows).toBeGreaterThan(visibleRows);
});

test("the wheel reaches the last Row of a long document, still windowed (§11.2)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { visibleRows, totalRows } = await gridWindow(page);

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, 100000);

  await expect
    .poll(async () => (await gridWindow(page)).indices.at(-1))
    .toBe(totalRows - 1);
  await expect(
    page.locator(`[data-row="${String(totalRows - 1)}"]`),
  ).toBeVisible();

  const { indices } = await gridWindow(page);
  expect(indices.length).toBeLessThanOrEqual(visibleRows + OVERSCAN * 2 + 1);
});

async function gridScrollOffset(page: Page) {
  return page.locator("[data-grid-scroll]").evaluate((el) => el.scrollTop);
}

interface CursorRowEdges {
  rowTop: number;
  rowBottom: number;
  viewTop: number;
  viewBottom: number;
}

async function cursorRowEdges(page: Page): Promise<CursorRowEdges | null> {
  const position = await cursorPosition(page);
  const row = await page
    .locator(`[data-row="${String(position.row)}"]`)
    .boundingBox();
  const view = await page.locator("[data-grid-scroll]").boundingBox();

  expect(row).not.toBeNull();
  expect(view).not.toBeNull();
  if (row === null || view === null) return null;

  return {
    rowTop: row.y,
    rowBottom: row.y + row.height,
    viewTop: view.y,
    viewBottom: view.y + view.height,
  };
}

async function expectCursorRowVisible(page: Page) {
  await expect
    .poll(async () => {
      const edges = await cursorRowEdges(page);
      if (edges === null) return false;

      return (
        edges.rowTop >= edges.viewTop && edges.rowBottom <= edges.viewBottom
      );
    })
    .toBe(true);
}

async function expectCursorRowAtViewBottom(page: Page) {
  await expect
    .poll(async () => {
      const edges = await cursorRowEdges(page);
      if (edges === null) return false;

      return Math.round(edges.rowBottom - edges.viewBottom) === 0;
    })
    .toBe(true);
}

test("j on the bottom Row scrolls by exactly one Row to reveal the Cursor (§11.4)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH, totalRows, visibleRows } = await gridWindow(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);

  for (let index = 0; index < visibleRows - 1; index++) {
    await page.keyboard.press("j");
  }

  expect(await cursorPosition(page)).toMatchObject({ row: visibleRows - 1 });
  expect(await gridScrollOffset(page)).toBe(0);

  await page.keyboard.press("j");

  expect(await cursorPosition(page)).toMatchObject({ row: visibleRows });
  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH));
  await expectCursorRowVisible(page);
  await expectCursorRowAtViewBottom(page);
});

test("G scrolls the Cursor's Row into view with the minimum scroll, and gg scrolls back (§11.4)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { totalRows, visibleRows } = await gridWindow(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);

  await page.keyboard.press("G");

  const landed = await cursorPosition(page);
  expect(landed.row).toBeGreaterThan(visibleRows);
  await expect.poll(async () => gridScrollOffset(page)).toBeGreaterThan(0);
  await expectCursorRowVisible(page);
  await expectCursorRowAtViewBottom(page);

  await page.keyboard.press("g");
  await page.keyboard.press("g");

  expect(await cursorPosition(page)).toMatchObject({ row: 0 });
  await expect.poll(async () => gridScrollOffset(page)).toBe(0);
  await expectCursorRowVisible(page);
});

test("k on the top Row scrolls by one Row back (§11.4)", async ({ page }) => {
  await boot(page, { path: "/long" });

  const { cellH, visibleRows } = await gridWindow(page);
  await page.keyboard.press("G");
  await expect.poll(async () => gridScrollOffset(page)).toBeGreaterThan(0);
  await expectCursorRowAtViewBottom(page);
  const revealed = await gridScrollOffset(page);

  for (let index = 0; index < visibleRows - 1; index++) {
    await page.keyboard.press("k");
  }
  expect(await gridScrollOffset(page)).toBe(revealed);

  await page.keyboard.press("k");

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(revealed - cellH));
  await expectCursorRowVisible(page);
});

test("sideways motions never scroll (§11.4)", async ({ page }) => {
  await boot(page, { path: "/long" });

  await page.keyboard.press("G");
  await expect.poll(async () => gridScrollOffset(page)).toBeGreaterThan(0);
  await expectCursorRowAtViewBottom(page);
  const revealed = await gridScrollOffset(page);

  for (const key of ["l", "l", "h", "$", "^"]) {
    await page.keyboard.press(key);
  }

  expect(await gridScrollOffset(page)).toBe(revealed);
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

  await expect.poll(async () => gridScrollOffset(page)).toBeGreaterThan(0);
  await expectCursorRowVisible(page);
  const scrolled = await gridScrollOffset(page);

  await page.keyboard.press("Control+u");
  await page.keyboard.press("Control+u");
  await page.keyboard.press("Control+u");

  await expect.poll(async () => gridScrollOffset(page)).toBeLessThan(scrolled);
  await expectCursorRowVisible(page);
});

test("a scroll that ends between Rows snaps to one and clamps the Cursor into the viewport (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH, totalRows, visibleRows } = await gridWindow(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, cellH * 2 + cellH / 4);

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH * 2));
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });
});

test("a settled scroll leaves the Cursor where it is while it stays visible (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH } = await gridWindow(page);
  await page.keyboard.press("j");
  await page.keyboard.press("j");
  expect(await cursorPosition(page)).toEqual({ row: 2, col: 0, ch: "T" });

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, cellH + cellH / 4);

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH));
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });

  await page.mouse.wheel(0, -cellH - cellH / 4);

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(0);
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });
});

test("a settled scroll clamps the Cursor to the bottom visible Row when it scrolls past it (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH, visibleRows } = await gridWindow(page);

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, cellH * 2 + cellH / 4);
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });

  for (let index = 0; index < visibleRows - 1; index++) {
    await page.keyboard.press("j");
  }
  expect(await cursorPosition(page)).toMatchObject({ row: visibleRows + 1 });

  await page.mouse.wheel(0, -cellH - cellH / 4);

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH));
  await expect
    .poll(async () => cursorPosition(page))
    .toMatchObject({ row: visibleRows, col: 0 });
});

test("a settled scroll clamps the Cursor into the viewport at its desired column (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH } = await gridWindow(page);

  await page.keyboard.press("$");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 16, ch: "t" });

  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, cellH + cellH / 4);

  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 1, col: 0, ch: " " });

  await page.keyboard.press("k");
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 0, col: 16, ch: "t" });
});

test("the idle debounce settles a scroll whose scrollend never reaches the container (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH } = await gridWindow(page);

  await page.evaluate(() => {
    window.addEventListener(
      "scrollend",
      (event) => event.stopPropagation(),
      true,
    );
  });

  await page.locator("[data-grid-scroll]").evaluate(
    async (scroll, scrollTop) => {
      scroll.scrollTop = scrollTop;
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          resolve(null);
        });
      });
    },
    cellH * 2 + cellH / 4,
  );

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH * 2));
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });
});

test("a key pressed mid-scroll settles first, then the motion applies (§11.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH } = await gridWindow(page);

  await page.locator("[data-grid-scroll]").evaluate(
    async (scroll, scrollTop) => {
      const ended = new Promise<void>((resolve) => {
        scroll.addEventListener("scrollend", () => resolve(), { once: true });
      });

      scroll.scrollTop = scrollTop;
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "j", cancelable: true }),
      );
      await ended;
    },
    cellH + cellH * 0.4,
  );

  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });
  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH));
});

async function screenCols(page: Page) {
  return page
    .locator("[data-grid-scroll] [data-row]")
    .first()
    .locator("span")
    .count();
}

async function fittedCols(page: Page) {
  const box = await page.evaluate(() => {
    const scroll = document.querySelector("[data-grid-scroll]");
    const cell = document.querySelector("[data-row] span");
    if (scroll === null || cell === null) return null;
    return {
      clientWidth: scroll.clientWidth,
      cellWidth: cell.getBoundingClientRect().width,
    };
  });

  expect(box).not.toBeNull();
  if (box === null) return 0;

  return Math.floor(box.clientWidth / box.cellWidth);
}

async function waitForReflow(page: Page) {
  await expect
    .poll(async () => {
      const rendered = await screenCols(page);
      const fitted = await fittedCols(page);
      return rendered === fitted;
    })
    .toBe(true);
}

async function paragraphRows(page: Page) {
  return page
    .locator('[data-grid-scroll] [data-row][data-line="2"]')
    .evaluateAll((els) => els.map((el) => el.textContent));
}

async function paragraphText(page: Page) {
  return (await paragraphRows(page)).map((row) => row.trimEnd()).join(" ");
}

async function expectRowWidths(page: Page, cols: number) {
  const widths = await page
    .locator("[data-grid-scroll] [data-row]")
    .evaluateAll((els) => els.map((el) => el.querySelectorAll("span").length));

  expect(new Set(widths)).toEqual(new Set([cols]));
}

test("a viewport width change re-wraps every ScreenRow, and widening wraps back (§10.3, §10.4)", async ({
  page,
}) => {
  const narrowCols = await screenCols(page);
  const narrowRows = await paragraphRows(page);

  await page.setViewportSize({ width: 720, height: 480 });
  await waitForReflow(page);

  const wideCols = await screenCols(page);
  const wideRows = await paragraphRows(page);

  expect(wideCols).toBeGreaterThan(narrowCols);
  expect(wideRows.length).toBeLessThan(narrowRows.length);
  expect(await paragraphText(page)).toBe(PARAGRAPH);
  await expectRowWidths(page, wideCols);

  const heading = page.locator('[data-row][data-line="0"]');
  expect(await heading.count()).toBe(1);
  expect(await heading.textContent()).toBe(
    "# Personal site".padEnd(wideCols, " "),
  );

  await page.setViewportSize({ width: 360, height: 240 });
  await waitForReflow(page);

  expect(await screenCols(page)).toBe(narrowCols);
  expect(await paragraphRows(page)).toEqual(narrowRows);
  await expectRowWidths(page, narrowCols);
});

test("a shorter viewport resizes the window without re-wrapping (§10.3)", async ({
  page,
}) => {
  const before = await gridWindow(page);
  const beforeCols = await screenCols(page);
  const beforeRows = await paragraphRows(page);

  await page.setViewportSize({ width: 360, height: 200 });

  await expect
    .poll(async () => (await gridWindow(page)).visibleRows)
    .toBeLessThan(before.visibleRows);

  const after = await gridWindow(page);

  expect(after.totalRows).toBe(before.totalRows);
  expect(after.cellH).toBe(before.cellH);
  expect(await screenCols(page)).toBe(beforeCols);
  expect((await paragraphRows(page))[0]).toBe(beforeRows[0]);
});

test("rapid resizes settle on the last viewport size (§10.4)", async ({
  page,
}) => {
  const startCols = await screenCols(page);

  for (const width of [340, 330, 350, 320]) {
    await page.setViewportSize({ width, height: 480 });
  }
  await waitForReflow(page);

  const settledCols = await screenCols(page);

  expect(settledCols).toBe(await fittedCols(page));
  expect(settledCols).toBeLessThan(startCols);
  await expectRowWidths(page, settledCols);
  expect(await paragraphText(page)).toBe(PARAGRAPH);
});

async function cellBox(page: Page, options: { row: number; col: number }) {
  const box = await page
    .locator(`[data-row="${String(options.row)}"] span`)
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

test("a click on a Cell moves the Cursor there and sets the desired column (§17)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 480 });
  await boot(page);
  await expect(
    page.locator("[data-grid-scroll] [data-row]").first(),
  ).toBeVisible();

  await clickCellAt(page, { row: 0, col: 2 });
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 2, ch: "P" });
  await expectStatus(page, "/   1:3    NORMAL");

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  expect(await cursorPosition(page)).toEqual({ row: 2, col: 2, ch: "m" });

  await clickCellAt(page, { row: 2, col: 5 });
  expect(await cursorPosition(page)).toEqual({ row: 2, col: 5, ch: "k" });
  await expectStatus(page, "/   3:6    NORMAL");
});

test("a click on a filler Cell clamps to the Row's last Char and sets the desired column to the clicked screen column (§17)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 480 });
  await boot(page);
  await expect(
    page.locator("[data-grid-scroll] [data-row]").first(),
  ).toBeVisible();

  await clickCellAt(page, { row: 0, col: 20 });

  expect(await cursorPosition(page)).toEqual({ row: 0, col: 14, ch: "e" });
  await expectStatus(page, "/   1:15   NORMAL");

  await page.keyboard.press("j");
  await page.keyboard.press("j");
  expect(await cursorPosition(page)).toMatchObject({ row: 2, col: 20 });
});

test("a click on an internal link Cell follows the link in the same tab (§17, §14.3)", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 720, height: 480 });
  await boot(page, { path: "/links" });

  const navigated = page.waitForURL((url) => url.pathname === "/");
  await clickCellAt(page, { row: 2, col: 1 });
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
  await page.setViewportSize({ width: 720, height: 480 });
  await boot(page, { path: "/links" });

  const popupPromise = page.waitForEvent("popup");
  await clickCellAt(page, { row: 4, col: 5 });
  const popup = await popupPromise;

  expect(popup.url()).toBe("https://example.com/");
  expect(await popup.evaluate(() => window.opener === null)).toBe(true);
  expect(new URL(page.url()).pathname).toBe("/links");
  expect(await cursorPosition(page)).toEqual({ row: 4, col: 5, ch: "p" });
  await expectStatus(page, "/links  5:6   NORMAL");

  await page.keyboard.press("k");
  await page.keyboard.press("j");
  expect(await cursorPosition(page)).toEqual({ row: 4, col: 5, ch: "p" });
});

test("a click on a filler Cell of a link Row clamps to its last Char instead of following the link (§17)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 480 });
  await boot(page, { path: "/links" });

  await clickCellAt(page, { row: 2, col: 20 });

  expect(await cursorPosition(page)).toEqual({ row: 2, col: 15, ch: ")" });
});

test("a click on the status row or outside the grid does nothing (§17)", async ({
  page,
}) => {
  await page.keyboard.press("l");
  await expectStatus(page, "/   1:2    NORMAL");

  await page.locator("[data-status]").click();
  await page.mouse.click(5, 5);

  expect(await cursorPosition(page)).toEqual({ row: 0, col: 1, ch: " " });
  await expectStatus(page, "/   1:2    NORMAL");
});

test("a click that arrives mid-scroll settles the scroll first, then applies to the Cell under the pointer (§17)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });

  const { cellH } = await gridWindow(page);
  const cell = await cellBox(page, { row: 0, col: 0 });
  if (cell === null) return;

  await page.locator("[data-grid-scroll]").evaluate(
    (scroll, options) => {
      const rect = scroll.getBoundingClientRect();
      scroll.scrollTop = options.cellH * 2.4;
      const init = {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: rect.left + options.cellW / 2,
        clientY: rect.top + options.cellH * 0.7,
      };
      scroll.dispatchEvent(new MouseEvent("mousedown", init));
      scroll.dispatchEvent(new MouseEvent("click", init));
    },
    { cellH, cellW: cell.width },
  );

  await expect
    .poll(async () => Math.round(await gridScrollOffset(page)))
    .toBe(Math.round(cellH * 2));
  await expect
    .poll(async () => cursorPosition(page))
    .toEqual({ row: 2, col: 0, ch: "T" });
});

test("a click clears a pending key sequence (§17)", async ({ page }) => {
  await page.keyboard.press("l");
  await page.keyboard.press("g");

  await clickCellAt(page, { row: 0, col: 2 });
  await page.keyboard.press("g");

  expect(await cursorPosition(page)).toEqual({ row: 0, col: 2, ch: "P" });

  await page.keyboard.press("g");
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });
});

test("text selection is disabled and drag, right click and middle click do not move the Cursor (§17)", async ({
  page,
}) => {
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
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });

  const target = await cellBox(page, { row: 2, col: 5 });
  if (target === null) return;

  await page.mouse.click(
    target.x + target.width / 2,
    target.y + target.height / 2,
    {
      button: "right",
    },
  );
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });

  await page.mouse.click(
    target.x + target.width / 2,
    target.y + target.height / 2,
    {
      button: "middle",
    },
  );
  expect(await cursorPosition(page)).toEqual({ row: 0, col: 0, ch: "#" });
});
