import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { root } from "#src/root.ts";
import type { Page } from "#src/types.ts";

function build(): void {
  execFileSync(process.execPath, ["scripts/build.ts"], { cwd: root });
}

test("the content build writes a Page artifact in the §5.2 shape (§5.2, §7.2)", () => {
  build();

  const raw: unknown = JSON.parse(
    readFileSync(new URL("../dist/pages/index.json", import.meta.url), "utf8"),
  );
  const page = raw as Page;

  assert.equal(typeof page.title, "string");
  assert.notEqual(page.title, "");
  assert.equal(typeof page.description, "string");
  assert.notEqual(page.description, "");
  assert.ok(Array.isArray(page.lines));
  assert.ok(
    page.lines
      .flat()
      .every(
        (char) =>
          typeof char.ch === "string" &&
          char.ch.length === 1 &&
          typeof char.group === "string",
      ),
  );
  assert.equal(
    page.lines[0]?.map((char) => char.ch).join(""),
    "# Personal site",
  );
});

test("the content build copies the raw source beside the Page (§7.2, §8.3)", () => {
  build();

  const source = readFileSync(new URL("../content/index.md", import.meta.url));
  const copy = readFileSync(
    new URL("../dist/markdown/index.md", import.meta.url),
  );

  assert.ok(source.equals(copy));
});
