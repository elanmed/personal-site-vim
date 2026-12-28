import { expect, test } from "@playwright/test";
import { boot } from "#e2e/helpers.ts";

test("the served page boots to its readiness marker (§19.3)", async ({
  page,
}) => {
  await boot(page);
  await expect(page.locator("#root")).not.toBeEmpty();
});

test("the head preloads both grid font faces and declares them font-display: block (§9, decision 23)", async ({
  page,
}) => {
  await boot(page);

  const preloads = await page
    .locator('head link[rel="preload"][as="font"]')
    .evaluateAll((links) =>
      links.map((link) => ({
        href: link.getAttribute("href"),
        type: link.getAttribute("type"),
        crossorigin: link.hasAttribute("crossorigin"),
      })),
    );
  const displays = await page.evaluate(() =>
    Array.from(document.styleSheets).flatMap((sheet) =>
      Array.from(sheet.cssRules)
        .filter((rule) => rule instanceof CSSFontFaceRule)
        .map((rule) => rule.style.getPropertyValue("font-display")),
    ),
  );

  expect(preloads).toEqual([
    { href: "/fonts/ComicMono.ttf", type: "font/ttf", crossorigin: true },
    {
      href: "/fonts/ComicMono-Bold.ttf",
      type: "font/ttf",
      crossorigin: true,
    },
  ]);
  expect(displays).toEqual(["block", "block"]);
});
