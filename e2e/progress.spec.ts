import { expect, test, type Page } from "@playwright/test";
import {
  boot,
  NARROW_WINDOW,
  pressGt,
  TALL_WIDE_WINDOW,
  viewport,
  wheelRows,
} from "#e2e/helpers.ts";

async function boxOf(
  page: Page,
  selector: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  return page.locator(selector).evaluate((el) => {
    const rect = el.getBoundingClientRect();

    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
}

async function fillWidth(page: Page): Promise<number> {
  return (await boxOf(page, "[data-progress-fill]")).width;
}

async function fillTransform(page: Page): Promise<string> {
  return page
    .locator("[data-progress-fill]")
    .evaluate((el) => getComputedStyle(el).transform);
}

async function fillTransition(page: Page): Promise<{
  transitionProperty: string;
  transitionDuration: string;
  transitionTimingFunction: string;
}> {
  return page.locator("[data-progress-fill]").evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      transitionProperty: style.transitionProperty,
      transitionDuration: style.transitionDuration,
      transitionTimingFunction: style.transitionTimingFunction,
    };
  });
}

async function backgroundColor(page: Page, selector: string): Promise<string> {
  return page
    .locator(selector)
    .evaluate((el) => getComputedStyle(el).backgroundColor);
}

test("the Progress bar is a 3px hairline in the container's top padding, full width (§10.1, §11.5)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: NARROW_WINDOW });

  const bar = page.locator("[data-progress]");
  await expect(bar).toBeVisible();

  const container = await boxOf(page, "[data-grid]");
  const scroll = await boxOf(page, "[data-grid-scroll]");
  const barBox = await boxOf(page, "[data-progress]");

  expect(barBox.width).toBeCloseTo(container.width, 0);
  expect(barBox.height).toBeCloseTo(3, 0);
  expect(barBox.y).toBeCloseTo(container.y, 0);
  expect(scroll.y).toBeCloseTo(container.y + 8, 0);
  expect(barBox.y + barBox.height).toBeLessThanOrEqual(scroll.y);
});

test("the fill is the scroll fraction, 0 at the top and full at the last screen (§11.5)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: NARROW_WINDOW });
  const { visibleRows, totalRows } = await viewport(page);
  expect(totalRows).toBeGreaterThan(visibleRows + 1);

  expect(await fillTransform(page)).toBe("matrix(0, 0, 0, 1, 0, 0)");

  await wheelRows(page, totalRows);
  await expect
    .poll(async () => (await viewport(page)).topRow)
    .toBe(totalRows - visibleRows);

  const bar = await boxOf(page, "[data-progress]");
  await expect.poll(() => fillWidth(page)).toBeCloseTo(bar.width, 0);
  expect(await fillTransform(page)).toBe("matrix(1, 0, 0, 1, 0, 0)");
});

test("the fill tracks a partial scroll from the strip's left edge (§11.5)", async ({
  page,
}) => {
  await boot(page, { path: "/long", viewport: NARROW_WINDOW });
  expect(await viewport(page)).toEqual({
    topRow: 0,
    visibleRows: 6,
    totalRows: 262,
    cols: 22,
  });

  // 64 Rows in is a quarter of the 256-Row scroll range
  await wheelRows(page, 64);
  await expect.poll(async () => (await viewport(page)).topRow).toBe(64);

  const bar = await boxOf(page, "[data-progress]");
  await expect.poll(() => fillWidth(page)).toBeCloseTo(bar.width * 0.25, 0);

  const fill = await boxOf(page, "[data-progress-fill]");
  expect(fill.x).toBeCloseTo(bar.x, 0);
});

test("the bar is drawn on the homepage too (§11.5)", async ({ page }) => {
  await boot(page, { viewport: NARROW_WINDOW });

  const { visibleRows, totalRows } = await viewport(page);
  expect(totalRows).toBeGreaterThan(visibleRows);
  await expect(page.locator("[data-progress]")).toBeVisible();
});

test("no Progress bar when the ScreenRows fit the Viewport (§11.5)", async ({
  page,
}) => {
  await boot(page, { path: "/resume", viewport: TALL_WIDE_WINDOW });

  const { visibleRows, totalRows } = await viewport(page);
  expect(totalRows).toBeLessThanOrEqual(visibleRows);
  await expect(page.locator("[data-progress]")).toHaveCount(0);
});

test("the fill takes the --progress yellow of the theme and the strip stays --text-bg (§11.5, §15.2)", async ({
  page,
}) => {
  await boot(page, {
    path: "/long",
    viewport: NARROW_WINDOW,
    colorScheme: "dark",
  });

  const fillColor = () => backgroundColor(page, "[data-progress-fill]");
  const stripColor = () => backgroundColor(page, "[data-progress]");

  expect(await fillColor()).toBe("rgb(240, 198, 116)");
  expect(await stripColor()).toBe("rgb(29, 31, 33)");

  await pressGt(page);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await fillColor()).toBe("rgb(234, 183, 0)");
  expect(await stripColor()).toBe("rgb(245, 245, 245)");
});

test("the fill eases its scale over 150 ms (§11.5)", async ({ page }) => {
  await boot(page, { path: "/long", viewport: NARROW_WINDOW });

  expect(await fillTransition(page)).toEqual({
    transitionProperty: "transform",
    transitionDuration: "0.15s",
    transitionTimingFunction: "ease-out",
  });
});

test("the fill drops the transition under prefers-reduced-motion: reduce (§11.5)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page, { path: "/long", viewport: NARROW_WINDOW });

  expect(await fillTransition(page)).toEqual({
    transitionProperty: "none",
    transitionDuration: "0s",
    transitionTimingFunction: "ease",
  });
});

test.describe("on a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("the bar is drawn when the Document overflows the Viewport (§11.5)", async ({
    page,
  }) => {
    await boot(page, { path: "/long", viewport: NARROW_WINDOW });

    await expect(page.locator("[data-progress]")).toBeVisible();
  });
});
