import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toggleTheme, type Theme } from "#src/client/theme.ts";
import { fakeStorage, fakeVisitor } from "#src/server/test-helpers.ts";

describe("#toggleTheme", () => {
  it("flips a light root to dark and records the choice (§15.3)", () => {
    const root = fakeRoot("light");
    const storage = fakeStorage();

    const theme = toggleTheme({
      root,
      themeMemory: fakeVisitor({ storage }),
    });

    assert.equal(theme, "dark");
    assert.equal(root.getAttribute("data-theme"), "dark");
    assert.deepEqual(storage.writes, [["theme", "dark"]]);
  });

  it("flips a dark root to light and records the choice (§15.3)", () => {
    const root = fakeRoot("dark");
    const storage = fakeStorage();

    const theme = toggleTheme({
      root,
      themeMemory: fakeVisitor({ storage }),
    });

    assert.equal(theme, "light");
    assert.equal(root.getAttribute("data-theme"), "light");
    assert.deepEqual(storage.writes, [["theme", "light"]]);
  });

  it("treats a root with no data-theme as dark and flips it to light (§15.4)", () => {
    const root = fakeRoot(undefined);
    const storage = fakeStorage();

    const theme = toggleTheme({
      root,
      themeMemory: fakeVisitor({ storage }),
    });

    assert.equal(theme, "light");
    assert.equal(root.getAttribute("data-theme"), "light");
    assert.deepEqual(storage.writes, [["theme", "light"]]);
  });
  it("flips the theme the visitor loads rather than the root's data-theme", () => {
    const root = fakeRoot("light");
    const storage = fakeStorage([["theme", "dark"]]);

    const theme = toggleTheme({
      root,
      themeMemory: fakeVisitor({ storage }),
    });

    assert.equal(theme, "light");
    assert.deepEqual(storage.writes, [["theme", "light"]]);
  });

  it("falls back to the root's data-theme when the stored theme is neither dark nor light", () => {
    const root = fakeRoot("light");
    const storage = fakeStorage([["theme", "sepia"]]);

    const theme = toggleTheme({
      root,
      themeMemory: fakeVisitor({ storage }),
    });

    assert.equal(theme, "dark");
    assert.deepEqual(storage.writes, [["theme", "dark"]]);
  });
});

function fakeRoot(theme: Theme | undefined) {
  const attrs = new Map<string, string>(
    theme === undefined ? [] : [["data-theme", theme]],
  );

  return {
    getAttribute(name: string) {
      return attrs.get(name) ?? null;
    },
    setAttribute(name: string, value: string) {
      attrs.set(name, value);
    },
  };
}
