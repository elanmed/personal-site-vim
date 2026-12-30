import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeLinkColumns,
  linkAt,
  linkRunSegments,
} from "#src/client/links.ts";
import type { MdCursor } from "#src/client/cursor.ts";
import type { MdRow } from "#src/shared/types.ts";

function rowOf(
  chars: { ch: string; link?: string; newTab?: boolean }[],
): MdRow {
  return chars.map(({ ch, link, newTab }) => {
    if (link === undefined) return { ch, group: "text" };
    if (newTab === true) return { ch, group: "text", link, newTab: true };

    return { ch, group: "text", link };
  });
}

function cursorAt(mdRow: number, mdCol: number): MdCursor {
  return { mdRow, mdCol, desiredColumn: 0 };
}

describe("#linkAt", () => {
  it("reads the target from any cell of the link run (§14.1)", () => {
    const row = rowOf([
      { ch: "[", link: "/about" },
      { ch: "h", link: "/about" },
      { ch: "]", link: "/about" },
      { ch: "(", link: "/about" },
      { ch: "a", link: "/about" },
      { ch: ")", link: "/about" },
    ]);

    assert.deepEqual(
      [0, 1, 2, 3, 4, 5].map((mdCol) =>
        linkAt([row], { mdCursor: cursorAt(0, mdCol) }),
      ),
      [
        { href: "/about", newTab: false },
        { href: "/about", newTab: false },
        { href: "/about", newTab: false },
        { href: "/about", newTab: false },
        { href: "/about", newTab: false },
        { href: "/about", newTab: false },
      ],
    );
  });

  it("reads a public file's target as one that opens a new tab (§14.3)", () => {
    const row = rowOf([
      { ch: "i", link: "/blog/spiderman-2099.jpg", newTab: true },
    ]);

    assert.deepEqual(linkAt([row], { mdCursor: cursorAt(0, 0) }), {
      href: "/blog/spiderman-2099.jpg",
      newTab: true,
    });
  });

  it("returns undefined on a cell with no link (§14.1)", () => {
    const row = rowOf([{ ch: "s" }, { ch: "[" }]);
    assert.equal(linkAt([row], { mdCursor: cursorAt(0, 0) }), undefined);
  });

  it("returns undefined when the cursor is off the document (§14.1)", () => {
    assert.equal(linkAt([], { mdCursor: cursorAt(4, 2) }), undefined);
  });
});

describe("#linkRunSegments", () => {
  it("groups a link's cells into one run segment of column indices (§14.1, §17)", () => {
    const cells = rowOf([
      { ch: "s" },
      { ch: " " },
      { ch: "[", link: "/about" },
      { ch: "h", link: "/about" },
      { ch: "]", link: "/about" },
      { ch: ")", link: "/about" },
      { ch: " " },
      { ch: "t" },
    ]);

    assert.deepEqual(linkRunSegments(cells), [
      { target: "/about", fromCol: 2, toCol: 5 },
    ]);
  });

  it("starts a new run where the target changes or a cell has no link (§17)", () => {
    const cells = rowOf([
      { ch: "[", link: "/about" },
      { ch: "]", link: "/about" },
      { ch: "[", link: "https://example.com" },
      { ch: "]" },
      { ch: "[", link: "/about" },
      { ch: "]", link: "/about" },
    ]);

    assert.deepEqual(linkRunSegments(cells), [
      { target: "/about", fromCol: 0, toCol: 1 },
      { target: "https://example.com", fromCol: 2, toCol: 2 },
      { target: "/about", fromCol: 4, toCol: 5 },
    ]);
  });

  it("returns no runs for a row of plain cells (§17)", () => {
    assert.deepEqual(linkRunSegments(rowOf([{ ch: "a" }, { ch: "b" }])), []);
  });
});

describe("#activeLinkColumns", () => {
  it("marks every column of the run segments whose target is active (§17)", () => {
    const cells = rowOf([
      { ch: "[", link: "/about" },
      { ch: "]", link: "/about" },
      { ch: " " },
      { ch: "[", link: "https://example.com" },
      { ch: "e", link: "https://example.com" },
      { ch: "]" },
      { ch: "[", link: "/about" },
      { ch: "]", link: "/about" },
    ]);

    assert.deepEqual(
      [...activeLinkColumns(linkRunSegments(cells), ["https://example.com"])],
      [3, 4],
    );
    assert.deepEqual(
      [...activeLinkColumns(linkRunSegments(cells), ["/about"])],
      [0, 1, 6, 7],
    );
    assert.deepEqual(
      [...activeLinkColumns(linkRunSegments(cells), ["/blog"])],
      [],
    );
  });
});
