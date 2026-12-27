import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { followLink, linkAt } from "#src/client/links.ts";
import type { MdCursor } from "#src/client/cursor.ts";
import type { MdRow } from "#src/shared/types.ts";

function rowOf(chars: { ch: string; link?: string }[]): MdRow {
  return chars.map(({ ch, link }) =>
    link === undefined ? { ch, group: "text" } : { ch, group: "text", link },
  );
}

function cursorAt(mdRow: number, mdCol: number): MdCursor {
  return { mdRow, mdCol, desiredColumn: 0 };
}

function recorder(calls: unknown[][]) {
  return {
    assign: (route: string) => calls.push(["assign", route]),
    openExternal: (url: string) => calls.push(["openExternal", url]),
  };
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
      ["/about", "/about", "/about", "/about", "/about", "/about"],
    );
  });

  it("returns undefined on a cell with no link (§14.1)", () => {
    const row = rowOf([{ ch: "s" }, { ch: "[" }]);
    assert.equal(linkAt([row], { mdCursor: cursorAt(0, 0) }), undefined);
  });

  it("returns undefined when the cursor is off the document (§14.1)", () => {
    assert.equal(linkAt([], { mdCursor: cursorAt(4, 2) }), undefined);
  });
});

describe("#followLink", () => {
  it("assigns an internal target in the same tab (§14.3)", () => {
    const calls: unknown[][] = [];

    const message = followLink("/about", recorder(calls));

    assert.equal(message, null);
    assert.deepEqual(calls, [["assign", "/about"]]);
  });

  it("opens an http(s) target in a new tab without an opener (§14.2–14.3)", () => {
    const calls: unknown[][] = [];
    const browser = recorder(calls);

    const https = followLink("https://example.com/page", browser);
    const http = followLink("http://example.com/page", browser);

    assert.deepEqual([https, http], [null, null]);
    assert.deepEqual(calls, [
      ["openExternal", "https://example.com/page"],
      ["openExternal", "http://example.com/page"],
    ]);
  });

  it("reports no link under cursor when there is no target (§14.4, §13.2)", () => {
    const calls: unknown[][] = [];

    const message = followLink(undefined, recorder(calls));

    assert.equal(message, "no link under cursor");
    assert.deepEqual(calls, []);
  });
});
