import { expect, test } from "@playwright/test";
import { boot } from "#e2e/helpers.ts";

test("the served page boots to its readiness marker (§19.3)", async ({
  page,
}) => {
  await boot(page);
  await expect(page.locator("#root")).not.toBeEmpty();
});
