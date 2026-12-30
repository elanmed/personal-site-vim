import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  boot,
  cursorPosition,
  expectNoticeSeen,
  expectScrolled,
  expectStatus,
  NARROW_WINDOW,
  reload,
  storedState,
  viewport,
  wheelRows,
} from "#e2e/helpers.ts";

const SENTENCE =
  "This site is navigated with vim normal-mode keybindings - or a mouse if you prefer!";

async function shownNotice(page: Page): Promise<Locator> {
  const notice = page.locator("[data-notice]");
  await expect(notice).toBeVisible();
  return notice;
}

async function bootWithNotice(page: Page): Promise<Locator> {
  await boot(page, { path: "/long", stored: { noticeSeen: false } });
  return shownNotice(page);
}

async function noticeColors(notice: Locator) {
  return notice.evaluate((el) => ({
    background: getComputedStyle(el).backgroundColor,
    color: getComputedStyle(el).color,
  }));
}

async function noticeRect(notice: Locator) {
  return notice.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { x: Math.round(rect.left), width: Math.round(rect.width) };
  });
}

async function noticeLines(notice: Locator): Promise<number> {
  return notice.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  });
}

test("the notice is a one-paragraph message holding the sentence verbatim, pinned bottom-center (§16.2, §16.3)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);

  expect(await notice.evaluate((el) => el.tagName)).toBe("P");
  expect(await notice.textContent()).toBe(SENTENCE);
  expect(await page.locator("p").count()).toBe(1);
  expect(await page.locator("dialog").count()).toBe(0);
  expect(await notice.locator("h1, h2, ul, ol, button").count()).toBe(0);

  const box = await notice.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  const size = page.viewportSize();
  expect(size).not.toBeNull();
  if (size === null) return;

  expect(Math.round(box.x + box.width / 2)).toBe(Math.round(size.width / 2));
  expect(Math.round(size.height - (box.y + box.height))).toBe(24);
});

test("the notice is styled from the root palette variables and follows the theme (§16.3)", async ({
  page,
}) => {
  await boot(page, {
    path: "/long",
    colorScheme: "dark",
    stored: { noticeSeen: false },
  });
  const notice = await shownNotice(page);

  expect(await noticeColors(notice)).toEqual({
    background: "rgb(29, 31, 33)",
    color: "rgb(197, 200, 198)",
  });

  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "light");
  });
  expect(await noticeColors(notice)).toEqual({
    background: "rgb(245, 245, 245)",
    color: "rgb(55, 59, 65)",
  });
});

test("the notice goes on any key, the grid still handles it and noticeSeen is written (§16.4)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);
  const before = await cursorPosition(page);

  await page.keyboard.press("l");

  await expect(notice).toBeHidden();
  expect((await storedState(page)).noticeSeen).toBe("true");
  expect((await cursorPosition(page)).screenCol).toBe(before.screenCol + 1);
});

test("the notice goes on a click and the grid still handles it (§16.4)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);
  const before = await cursorPosition(page);

  await page.mouse.click(300, 200);

  await expect(notice).toBeHidden();
  expect((await storedState(page)).noticeSeen).toBe("true");
  await expect.poll(() => cursorPosition(page)).not.toEqual(before);
});

test("a click outside the grid dismisses the notice without moving the Cursor (§16.4)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);
  const before = await cursorPosition(page);

  await page.mouse.click(2, 2);

  await expect(notice).toBeHidden();
  expect((await storedState(page)).noticeSeen).toBe("true");
  expect(await cursorPosition(page)).toEqual(before);
});

test("the notice goes after ~8s and records noticeSeen (§16.4)", async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  const notice = await bootWithNotice(page);

  await page.clock.fastForward(7999);
  await expect(notice).toBeVisible();
  expect((await storedState(page)).noticeSeen).toBeNull();

  await page.clock.fastForward(1);
  await expect(notice).toBeHidden();
  expect((await storedState(page)).noticeSeen).toBe("true");
});

test("the notice shows on a first visit, is not recorded until dismissed, and never shows twice (§16.1)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);
  expect((await storedState(page)).noticeSeen).toBeNull();

  await reload(page);
  await expect(notice).toBeVisible();
  expect((await storedState(page)).noticeSeen).toBeNull();

  await page.keyboard.press("l");
  await expect(notice).toBeHidden();
  expect((await storedState(page)).noticeSeen).toBe("true");

  await reload(page);
  await expect(notice).toBeHidden();
  expect((await storedState(page)).noticeSeen).toBe("true");
});

test("? and Esc no longer open a help dialog (§16)", async ({ page }) => {
  await boot(page, { path: "/long", stored: { noticeSeen: true } });
  const notice = page.locator("[data-notice]");

  await page.keyboard.press("?");
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(notice).toHaveCount(0);
  await expectStatus(page, "unknown key: ?");

  await page.keyboard.press("Escape");
  await expectStatus(page, "unknown key: Esc");
});

test("the grid stays live while the notice shows: scrolling and reflow are not gated (§16.4)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);
  const before = await viewport(page);

  await wheelRows(page, 5);
  await expectScrolled(page);
  await expect(notice).toBeVisible();

  await page.setViewportSize({ width: 720, height: 240 });
  await expect
    .poll(async () => (await viewport(page)).visibleRows)
    .toBeLessThan(before.visibleRows);
  await expect(notice).toBeVisible();
});

test("the notice fits a narrow viewport without overflowing (§16.3)", async ({
  page,
}) => {
  await boot(page, {
    path: "/long",
    viewport: NARROW_WINDOW,
    stored: { noticeSeen: false },
  });
  const notice = await shownNotice(page);

  const box = await notice.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(NARROW_WINDOW.width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(NARROW_WINDOW.height);
});

test("the notice holds its width as the viewport narrows, shrinking only past the 16px side margin (§16.3)", async ({
  page,
}) => {
  const notice = await bootWithNotice(page);
  expect(await noticeLines(notice)).toBe(1);
  const wide = await noticeRect(notice);

  await page.setViewportSize({ width: 1024, height: 720 });
  expect((await noticeRect(notice)).width).toBe(wide.width);

  await page.setViewportSize(NARROW_WINDOW);
  expect(await noticeRect(notice)).toEqual({
    x: 16,
    width: NARROW_WINDOW.width - 32,
  });
  expect(await noticeLines(notice)).toBeGreaterThan(1);
});

test.describe("on a coarse pointer", () => {
  test.use({ hasTouch: true });

  test("the notice never shows and noticeSeen stays unset (§12.4, §16.1)", async ({
    page,
  }) => {
    await boot(page, { path: "/long", stored: { noticeSeen: false } });

    await expect(page.locator("[data-notice]")).toHaveCount(0);
    expect((await storedState(page)).noticeSeen).toBeNull();
  });

  test("a fresh visit to / records the keymaps as seen and still shows no notice (§12.4, §16.1)", async ({
    page,
  }) => {
    await boot(page, { stored: { noticeSeen: false } });

    await expect(page.locator("[data-notice]")).toHaveCount(0);
    await expectNoticeSeen(page);
  });
});
