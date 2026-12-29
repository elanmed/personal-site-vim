import { expect, test, type Page } from "@playwright/test";
import {
  boot,
  cursorPosition,
  expectCursor,
  NARROW_WINDOW,
  storedState,
} from "#e2e/helpers.ts";

test.use({ viewport: NARROW_WINDOW });

interface GlideRecord {
  transforms: string[];
  duration: number;
  easing: string;
  cursor: { screenRow: number; screenCol: number; ch: string };
  stored: string | null;
  cursorCells: number;
  paint: { animationName: string; color: string; backgroundColor: string };
}

declare global {
  interface Window {
    __glides?: GlideRecord[];
  }
}

async function recordGlides(page: Page): Promise<void> {
  await page.evaluate(() => {
    const records: GlideRecord[] = [];
    window.__glides = records;

    const grid = document.querySelector("[data-grid]");
    if (grid === null) throw new Error("the grid is missing");

    let current: Element | null = null;
    new MutationObserver(() => {
      const overlay = document.querySelector("[data-glide-overlay]");
      if (overlay === current) return;
      current = overlay;
      if (overlay === null) return;

      const glide = overlay
        .getAnimations()
        .find((entry) => !(entry instanceof CSSAnimation));
      const effect =
        glide?.effect instanceof KeyframeEffect ? glide.effect : null;
      if (effect === null) throw new Error("the overlay has no glide timing");

      const timing = effect.getTiming();
      const duration = timing.duration;
      const easing = timing.easing;
      if (typeof duration !== "number" || easing === undefined) {
        throw new Error("the overlay has no glide timing");
      }

      const screenRow = grid.getAttribute("data-cursor-row");
      const screenCol = grid.getAttribute("data-cursor-col");
      const ch = grid.getAttribute("data-cursor-ch");
      if (screenRow === null || screenCol === null || ch === null) {
        throw new Error("the grid does not state the Cursor's position");
      }

      const paint = getComputedStyle(overlay);

      records.push({
        transforms: effect.getKeyframes().map((frame) => {
          const transform = frame["transform"];
          if (typeof transform !== "string") {
            throw new Error("a glide keyframe has no transform");
          }

          return transform;
        }),
        duration,
        easing,
        cursor: {
          screenRow: Number(screenRow),
          screenCol: Number(screenCol),
          ch,
        },
        stored: localStorage.getItem("cursor"),
        cursorCells: document.querySelectorAll("[data-row] [data-cursor]")
          .length,
        paint: {
          animationName: paint.animationName,
          color: paint.color,
          backgroundColor: paint.backgroundColor,
        },
      });
    }).observe(grid, { childList: true, subtree: true });
  });
}

async function recordedGlides(page: Page): Promise<GlideRecord[]> {
  return page.evaluate(() => {
    const records = window.__glides;
    if (records === undefined) throw new Error("no glide probe is recording");

    return records;
  });
}

function parseTranslate(transform: string): { x: number; y: number } {
  const inner = transform.slice("translate(".length, -1);
  const comma = inner.indexOf(", ");

  return {
    x: Number.parseFloat(inner.slice(0, comma)),
    y: Number.parseFloat(inner.slice(comma + ", ".length)),
  };
}

async function cellOffset(
  page: Page,
  position: { screenRow: number; screenCol: number },
): Promise<{ x: number; y: number }> {
  return page
    .locator(`[data-row="${String(position.screenRow)}"] span[data-group]`)
    .nth(position.screenCol)
    .evaluate((el) => {
      const content = document.querySelector("[data-grid-scroll] > div");
      if (content === null) throw new Error("the grid has no content box");

      const cell = el.getBoundingClientRect();
      const box = content.getBoundingClientRect();

      return { x: cell.left - box.left, y: cell.top - box.top };
    });
}

test("a key-driven motion glides one overlay cursor from the cell it left to the destination cell (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  const from = await cellOffset(page, { screenRow: 0, screenCol: 0 });
  await recordGlides(page);

  await page.keyboard.press("G");
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);
  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);

  const destination = await cursorPosition(page);
  const to = await cellOffset(page, destination);
  const glides = await recordedGlides(page);
  expect(glides).toHaveLength(1);
  const [glide] = glides;
  expect(glide).toBeDefined();
  if (glide === undefined) return;

  const transforms = glide.transforms;
  expect(transforms).toHaveLength(2);
  const [start, end] = transforms;
  expect(start).toBeDefined();
  expect(end).toBeDefined();
  if (start === undefined || end === undefined) return;

  expect(parseTranslate(start)).toEqual({
    x: expect.closeTo(from.x, 1),
    y: expect.closeTo(from.y, 1),
  });
  expect(parseTranslate(end)).toEqual({
    x: expect.closeTo(to.x, 1),
    y: expect.closeTo(to.y, 1),
  });

  await expect(
    page.locator(`[data-row="${String(destination.screenRow)}"] [data-cursor]`),
  ).toHaveText(destination.ch);
});

test("the destination is the Cursor from the first frame, painting its own cursor only on landing (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long", colorScheme: "dark" });
  await recordGlides(page);

  await page.keyboard.press("G");
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);

  const destination = await cursorPosition(page);
  const stored = await storedState(page);
  const [glide] = await recordedGlides(page);
  expect(glide).toBeDefined();
  if (glide === undefined) return;

  expect(glide.cursor).toEqual(destination);
  await expect(page.locator("[data-cursorline]")).toHaveAttribute(
    "data-row",
    String(destination.screenRow),
  );
  expect(glide.stored).toBe(stored.cursor);
  expect(glide.cursorCells).toBe(0);
  expect(glide.paint).toEqual({
    animationName: "cursor-pulse",
    color: "rgb(29, 31, 33)",
    backgroundColor: "rgb(197, 200, 198)",
  });

  await expect(page.locator("[data-row] [data-cursor]")).toHaveCount(1);
  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
});

test("the glide lasts min(120 ms, 4 ms × d) eased out (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("l");
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);
  await page.keyboard.press("5");
  await page.keyboard.press("j");
  await expect.poll(() => recordedGlides(page)).toHaveLength(2);
  await page.keyboard.press("G");
  await expect.poll(() => recordedGlides(page)).toHaveLength(3);

  const glides = await recordedGlides(page);

  expect(glides.map((glide) => glide.duration)).toEqual([4, 20, 120]);
  expect(glides.map((glide) => glide.easing)).toEqual([
    "ease-out",
    "ease-out",
    "ease-out",
  ]);
});

test("another press ends the glide at the destination and the next move starts a fresh glide from there (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("G");
  await page.keyboard.press("x");

  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);

  await expect(page.locator("[data-row] [data-cursor]")).toHaveCount(1);

  const destination = await cursorPosition(page);
  await page.keyboard.press("k");
  await expect.poll(() => recordedGlides(page)).toHaveLength(2);

  const glides = await recordedGlides(page);
  expect(glides).toHaveLength(2);
  const [first, second] = glides;
  expect(first).toBeDefined();
  expect(second).toBeDefined();
  if (first === undefined || second === undefined) return;

  const landed = first.transforms[1];
  expect(landed).toBeDefined();
  if (landed === undefined) return;

  expect(second.transforms[0]).toBe(landed);
  expect((await cursorPosition(page)).screenRow).toBe(
    destination.screenRow - 1,
  );
});

test("a wheel scroll ends the glide at the destination and never starts one (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("G");
  await page.mouse.move(5, 5);
  await page.mouse.wheel(0, 100);

  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);
  await expect(page.locator("[data-row] [data-cursor]")).toHaveCount(1);
});

test("a touch move ends the glide at the destination and never starts one (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("G");
  await page.evaluate(() => {
    window.dispatchEvent(new Event("touchmove"));
  });

  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);
  await expect(page.locator("[data-row] [data-cursor]")).toHaveCount(1);
});

test("a navigation ends the glide at the destination (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("G");
  await page.goto("/");
  await expect(page.locator("[data-app-ready]")).toBeVisible();

  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
  await expect(page.locator("[data-row] [data-cursor]")).toHaveCount(1);
});

test("a reflow ends the glide at the destination and never starts one (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("G");
  await page.setViewportSize({ width: 520, height: 300 });

  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
  await expect.poll(() => recordedGlides(page)).toHaveLength(1);
  await expect(page.locator("[data-row] [data-cursor]")).toHaveCount(1);
});

test("a click moves the Cursor without gliding (§12.3)", async ({ page }) => {
  await boot(page, { path: "/long" });
  await recordGlides(page);

  const cell = await page
    .locator("[data-row] span[data-group]:not([data-link])")
    .nth(60)
    .boundingBox();
  expect(cell).not.toBeNull();
  if (cell === null) return;

  const before = await cursorPosition(page);
  await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2);

  await expect.poll(() => cursorPosition(page)).not.toEqual(before);
  expect(await recordedGlides(page)).toEqual([]);
  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
});

test("nothing glides under prefers-reduced-motion: reduce (§12.3)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page, { path: "/long" });
  await recordGlides(page);

  await page.keyboard.press("G");

  const destination = await cursorPosition(page);
  await expect(
    page.locator(`[data-row="${String(destination.screenRow)}"] [data-cursor]`),
  ).toHaveText(destination.ch);
  expect(await recordedGlides(page)).toEqual([]);
  await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
});

test("nothing glides while the help dialog is open (§12.3)", async ({
  page,
}) => {
  await boot(page, { path: "/long" });
  await page.keyboard.press("?");
  await expect(page.locator("dialog[data-help]")).toBeVisible();
  await recordGlides(page);

  const before = await cursorPosition(page);
  await page.keyboard.press("G");

  await expectCursor(page, before);
  expect(await recordedGlides(page)).toEqual([]);
});

test.describe("on a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("no glide overlay is ever painted (§12.3, §12.4)", async ({ page }) => {
    await boot(page, { path: "/long" });
    await recordGlides(page);

    for (const key of ["G", "j", "l"]) {
      await page.keyboard.press(key);
    }

    expect(await recordedGlides(page)).toEqual([]);
    await expect(page.locator("[data-glide-overlay]")).toHaveCount(0);
  });
});
