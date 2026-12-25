import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 240 } });

const PARAGRAPH =
  "A markdown-backed personal site that renders each document as a grid of character cells, navigated with vim normal-mode keys.";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-app-ready]")).toBeVisible();
  await expect(
    page.locator("[data-grid-scroll] [data-row]").first(),
  ).toBeVisible();
});

test("paints each Line as Rows of Cells, every Row exactly cols Cells (§10.1–10.2, §11.1)", async ({
  page,
}) => {
  const rows = page.locator("[data-grid-scroll] [data-row]");
  const cols = await rows.first().locator("span").count();

  expect(cols).toBeGreaterThan(20);

  const counts = await rows.evaluateAll((els) =>
    els.map((el) => el.querySelectorAll("span").length),
  );
  expect(new Set(counts).size).toBe(1);

  const heading = page.locator('[data-row][data-line="0"]');
  await expect(heading).toHaveCount(1);
  expect(await heading.textContent()).toBe("# Personal site".padEnd(cols, " "));
});

test("an empty Line is one blank Row (§10.2)", async ({ page }) => {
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
  expect(texts.map((text) => text.replace(/\s+$/, "")).join(" ")).toBe(
    PARAGRAPH,
  );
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
  expect(await scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);

  const afterBox = await status.boundingBox();
  expect(afterBox?.y).toBeCloseTo(statusBox.y, 0);
});

test("paints Cells from the dark palette variables keyed by group name (§4.4, §15.2)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("[data-app-ready]")).toBeVisible();

  const line = page.locator('[data-row][data-line="0"]');
  const marker = line.locator('[data-group="punctuation.special"]').first();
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
