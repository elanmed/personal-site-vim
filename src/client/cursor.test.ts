import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FIND_MOTIONS,
  MD_ORIGIN,
  anchorMdCursor,
  clampCursorToViewport,
  clampMdCursor,
  findHighlightRanks,
  findMdCursor,
  moveMdCursor,
  reversedFindMotion,
  screenCellAt,
  scrollAnchorOf,
  screenCursorAtPoint,
  restoredScrollTop,
  toMdCursor,
  toScreenCursor,
  type FindMotion,
  type MdCursor,
  type Motion,
} from "#src/client/cursor.ts";
import {
  layoutScreenRows,
  type ScreenGeometry,
  type ScreenLayout,
  type Viewport,
} from "#src/client/geometry.ts";
import { lineOf } from "#src/server/test-helpers.ts";
import type { MdRow } from "#src/shared/types.ts";

// Test comments draw each ScreenRow on its own line and bracket the
// cursor's MdCell; "[ ]" is col 0 of an empty or all-blank row, "→" a move.

// cols 6:
// "alpha "
// "beta "
// "gamma"
// ""
// "one "
// "two"
const PAGE_LINES: MdRow[] = [lineOf("alpha beta gamma"), [], lineOf("one two")];
const PAGE_ROWS = layoutScreenRows(PAGE_LINES, 6);
// cols 6, beside a 4-cell (40px) Gutter:
// " 1 " "alpha "
const GEOMETRY: ScreenGeometry = {
  cellW: 10,
  cellH: 20,
  cols: 6,
  rows: 6,
  gutterCols: 4,
};
// cols 10:
// "  deep"
// "   "
// ""
const INDENTED_LINES: MdRow[] = [lineOf("  deep"), lineOf("   "), []];
const INDENTED_ROWS = layoutScreenRows(INDENTED_LINES, 10);
// cols 10:
// "ab"
// ""
const TRAILING_BLANK_LINES: MdRow[] = [lineOf("ab"), []];
// cols 10:
// ""
// "ab"
const LEADING_BLANK_LINES: MdRow[] = [[], lineOf("ab")];
// cols 10:
// "ab  "
// "cd"
const TRAILING_SPACES_LINES: MdRow[] = [lineOf("ab  "), lineOf("cd")];
// cols 10:
// "   "
const ALL_BLANK_LINES: MdRow[] = [lineOf("   ")];
// cols 4:
// "abcd"
// "efgh"
// " ij"
const LONG_TOKEN_LINES: MdRow[] = [lineOf("abcdefgh ij")];
// cols 6:
// "      "
// "deep"
// "      "
// "x"
const WRAPPED_INDENT_LINES: MdRow[] = [lineOf("      deep"), lineOf("      x")];
// cols 10:
// "foo(bar)"
const PUNCTUATION_LINES: MdRow[] = [lineOf("foo(bar)")];
// cols 10:
// "-->x"
const ARROW_LINES: MdRow[] = [lineOf("-->x")];
// cols 10:
// "a_1 b"
const KEYWORD_LINES: MdRow[] = [lineOf("a_1 b")];
// cols 20:
// "foo(bar) baz"
// "qux"
const WORD_LINES: MdRow[] = [lineOf("foo(bar) baz"), lineOf("qux")];
// cols 20:
// "**ab** cd"
const MARKUP_LINES: MdRow[] = [lineOf("**ab** cd")];
// cols 10:
// "x½y"
const HALF_LINES: MdRow[] = [lineOf("x½y")];
// cols 10:
// "ab"
// ""
// ""
// "cd"
const TWO_BLANK_LINES: MdRow[] = [lineOf("ab"), [], [], lineOf("cd")];
// cols 10:
// "ab"
// ""
// "cd"
// "ef"
// ""
// "gh"
const PARAGRAPH_LINES: MdRow[] = [
  lineOf("ab"),
  [],
  lineOf("cd"),
  lineOf("ef"),
  [],
  lineOf("gh"),
];
// cols 20:
// "One. Two! Three?"
// "Next one. Last"
const SENTENCE_LINES: MdRow[] = [
  lineOf("One. Two! Three?"),
  lineOf("Next one. Last"),
];

function viewport(rows: number, topScreenRow = 0): Viewport {
  return { topScreenRow, rows };
}

function move(
  motion: Motion,
  options: {
    mdCursor: MdCursor;
    rows?: number;
    topScreenRow?: number;
    count?: number;
  },
): MdCursor {
  return moveMdCursor({
    mdRows: PAGE_LINES,
    screenRows: PAGE_ROWS,
    mdCursor: options.mdCursor,
    motion,
    viewport: viewport(options.rows ?? 6, options.topScreenRow ?? 0),
    count: options.count ?? 1,
  });
}

function moveIndented(motion: Motion, mdCursor: MdCursor): MdCursor {
  return moveMdCursor({
    mdRows: INDENTED_LINES,
    screenRows: INDENTED_ROWS,
    mdCursor,
    motion,
    viewport: viewport(2),
    count: 1,
  });
}

function moveOn(
  mdRows: MdRow[],
  options: {
    motion: Motion;
    mdCursor: MdCursor;
    cols?: number;
    count?: number;
  },
): MdCursor {
  return moveMdCursor({
    mdRows,
    screenRows: layoutScreenRows(mdRows, options.cols ?? 10),
    mdCursor: options.mdCursor,
    motion: options.motion,
    viewport: viewport(6),
    count: options.count ?? 1,
  });
}

function findOn(
  mdRows: MdRow[],
  options: {
    motion: FindMotion;
    char: string;
    mdCursor: MdCursor;
    cols?: number;
    count?: number;
    repeat?: boolean;
  },
): MdCursor | null {
  return findMdCursor({
    mdRows,
    screenRows: layoutScreenRows(mdRows, options.cols ?? 10),
    mdCursor: options.mdCursor,
    motion: options.motion,
    char: options.char,
    count: options.count ?? 1,
    repeat: options.repeat ?? false,
  });
}

describe("#toScreenCursor", () => {
  it("puts an MdCursor on the ScreenRow of its MdRow that holds its MdCell", () => {
    // "alpha "
    // "b[e]ta "
    // "gamma"
    //   md (0,7) is screen (1,1)
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      }),
      { screenRow: 1, screenCol: 1 },
    );
  });

  it("puts an MdCursor on an empty MdRow's blank ScreenRow at cell 0", () => {
    // "alpha "
    // "beta "
    // "gamma"
    // "[ ]"
    // "one "
    // "two"
    //   mdRow 1 is a blank ScreenRow at col 0
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      }),
      { screenRow: 3, screenCol: 0 },
    );
  });

  it("puts an MdCursor on the last MdCell of the MdRow's final ScreenRow", () => {
    // "one "
    // "tw[o]"
    //   md (2,6) is screen (5,2)
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 2 },
      }),
      { screenRow: 5, screenCol: 2 },
    );
  });

  it("puts an MdCursor on the second ScreenRow of a hard-broken MdRow", () => {
    // "abcd"
    // "e[f]gh"
    // " ij"
    //   md (0,5) is screen (1,1)
    assert.deepEqual(
      toScreenCursor(layoutScreenRows(LONG_TOKEN_LINES, 4), {
        mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 1 },
      }),
      { screenRow: 1, screenCol: 1 },
    );
  });

  it("lands an MdCursor at the start of the last MdRow's final ScreenRow on that ScreenRow", () => {
    // "one "
    // "[t]wo"
    //   md (2,4) is the first MdCell of the last MdRow's final ScreenRow
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
      }),
      { screenRow: 5, screenCol: 0 },
    );
  });

  it("lands an MdCursor past the last ScreenRow on the last ScreenRow", () => {
    // "ab  "
    // "[c]d"  ← the last ScreenRow, where md (2,0) lands at col 0
    assert.deepEqual(
      toScreenCursor(layoutScreenRows(TRAILING_SPACES_LINES, 10), {
        mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      }),
      { screenRow: 1, screenCol: 0 },
    );
  });

  it("trips when the layout has no ScreenRows", () => {
    assert.throws(
      () => {
        toScreenCursor([], {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        });
      },
      { message: "assertAtRuntime failed" },
    );
  });

  it("puts an MdCursor on the ScreenRow that starts at its MdCol", () => {
    // "      "
    // "[d]eep"
    // "      "
    // "x"
    //   md (0,6) is screen (1,0)
    assert.deepEqual(
      toScreenCursor(layoutScreenRows(WRAPPED_INDENT_LINES, 6), {
        mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      }),
      { screenRow: 1, screenCol: 0 },
    );
  });
});

describe("#screenCellAt", () => {
  it("reads the ScreenCell at the ScreenCursor's row and column", () => {
    // "alpha "
    // "be[t]a "
    assert.deepEqual(screenCellAt(PAGE_ROWS, { screenRow: 1, screenCol: 2 }), {
      ch: "t",
      group: "text",
    });
  });
});

describe("#toMdCursor", () => {
  it("reads back the logical position and the landed screen column", () => {
    // "one "
    // "tw[o]"
    //   screen (5,2) → md (2,6), desiredColumn 2
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screenCursor: { screenRow: 5, screenCol: 2 },
      }),
      {
        mdRow: 2,
        mdCol: 6,
        desiredColumn: 2,
      },
    );
  });

  it("clamps a cell past the ScreenRow's last MdCell onto it, keeping the clicked screen column as desiredColumn", () => {
    // "one "
    // "tw[o]   "
    //   screen (5,4) is filler, clamps to "o" at col 2
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screenCursor: { screenRow: 5, screenCol: 4 },
      }),
      {
        mdRow: 2,
        mdCol: 6,
        desiredColumn: 4,
      },
    );
  });

  it("puts any cell of a blank ScreenRow at col 0, keeping the clicked screen column as desiredColumn", () => {
    // "[ ]" (blank ScreenRow of mdRow 1)
    //   screen (3,3) → md (1,0), desiredColumn 3
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screenCursor: { screenRow: 3, screenCol: 3 },
      }),
      {
        mdRow: 1,
        mdCol: 0,
        desiredColumn: 3,
      },
    );
  });

  it("reads back an MdCell from the second ScreenRow of a hard-broken MdRow", () => {
    // "abcd"
    // "efg[h]"
    // " ij"
    //   screen (1,3) → md (0,7), desiredColumn 3
    assert.deepEqual(
      toMdCursor(layoutScreenRows(LONG_TOKEN_LINES, 4), {
        screenCursor: { screenRow: 1, screenCol: 3 },
      }),
      {
        mdRow: 0,
        mdCol: 7,
        desiredColumn: 3,
      },
    );
  });
});

describe("#anchorMdCursor", () => {
  it("keeps the logical position and takes the wider row's screen column as the desired column (§10.5)", () => {
    // cols 6:
    // "alpha "
    // "be[t]a "
    // "gamma"
    //   re-wrapped at cols 16 → "alpha be[t]a gamma", desiredColumn 8
    assert.deepEqual(
      anchorMdCursor(layoutScreenRows(PAGE_LINES, 16), {
        mdCursor: { mdRow: 0, mdCol: 8, desiredColumn: 2 },
      }),
      { mdRow: 0, mdCol: 8, desiredColumn: 8 },
    );
  });

  it("takes the narrower row's screen column as the desired column (§10.5)", () => {
    // cols 16:
    // "alpha beta gam[m]a"
    //   re-wrapped at cols 6:
    //   "alpha "
    //   "beta "
    //   "gam[m]a" → desiredColumn 3
    assert.deepEqual(
      anchorMdCursor(PAGE_ROWS, {
        mdCursor: { mdRow: 0, mdCol: 14, desiredColumn: 14 },
      }),
      { mdRow: 0, mdCol: 14, desiredColumn: 3 },
    );
  });

  it("leaves the cursor alone when there are no ScreenRows (§10.5)", () => {
    // (no ScreenRows)
    assert.deepEqual(
      anchorMdCursor([], {
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 0, desiredColumn: 0 },
    );
  });
});

describe("#screenCursorAtPoint", () => {
  it("maps a point to its ScreenRow and ScreenCol", () => {
    // "alpha "
    // "beta  "
    // "ga[m]ma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (65,45) is screen (2,2), past the 40px Gutter
    assert.deepEqual(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 65, y: 45 },
        scrollTop: 0,
        geometry: GEOMETRY,
      }),
      { screenRow: 2, screenCol: 2 },
    );
  });

  it("reads the ScreenRow through the scroll offset", () => {
    // "alpha "
    // "beta  "
    // "ga[m]ma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (65,15) scrolled 40px is screen (2,2)
    assert.deepEqual(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 65, y: 15 },
        scrollTop: 40,
        geometry: GEOMETRY,
      }),
      { screenRow: 2, screenCol: 2 },
    );
  });

  it("returns the filler screen column unclamped", () => {
    // "alpha "
    // "beta  "
    // "gamma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (85,85) is screen (4,4), a filler Cell
    assert.deepEqual(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 85, y: 85 },
        scrollTop: 0,
        geometry: GEOMETRY,
      }),
      { screenRow: 4, screenCol: 4 },
    );
  });

  it("returns null outside the cols", () => {
    // "alpha "
    // "beta  "
    // "gamma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (105,25) is past the 6 cols
    assert.equal(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 105, y: 25 },
        scrollTop: 0,
        geometry: GEOMETRY,
      }),
      null,
    );
  });

  it("returns null outside the viewport", () => {
    // "alpha "
    // "beta  "
    // "gamma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (45,125) is past the 6 rows
    assert.equal(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 45, y: 125 },
        scrollTop: 0,
        geometry: GEOMETRY,
      }),
      null,
    );
  });

  it("returns null past the Document's last ScreenRow", () => {
    // "alpha "
    // "beta  "
    // "gamma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (45,15) scrolled to row 6, past the 6 ScreenRows
    assert.equal(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 45, y: 15 },
        scrollTop: 120,
        geometry: GEOMETRY,
      }),
      null,
    );
  });

  it("returns null for a point in the Gutter (§10.6, §17)", () => {
    // "alpha "
    // "beta  "
    // "gamma "
    // "[ ]"
    // "one   "
    // "two   "
    //   point (19,25) is in the 4-cell Gutter
    assert.equal(
      screenCursorAtPoint(PAGE_ROWS, {
        point: { x: 19, y: 25 },
        scrollTop: 0,
        geometry: GEOMETRY,
      }),
      null,
    );
  });
});

describe("#moveMdCursor", () => {
  describe("when moving down by ScreenRow", () => {
    it("lands at desiredColumn, keeping desiredColumn unclamped so the way back restores it", () => {
      // "a[l]pha "
      // "beta "
      // "gamma"
      //   → down
      // "alpha "
      // "beta[ ]"
      // "gamma"
      //   → down
      // "alpha "
      // "beta "
      // "gamm[a]"
      //   → up
      // "alpha "
      // "beta[ ]"
      // "gamma"
      const down = move("down", {
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 5 },
      });

      assert.deepEqual(down, { mdRow: 0, mdCol: 10, desiredColumn: 5 });
      assert.deepEqual(move("down", { mdCursor: down }), {
        mdRow: 0,
        mdCol: 15,
        desiredColumn: 5,
      });
      assert.deepEqual(
        move("up", { mdCursor: move("down", { mdCursor: down }) }),
        {
          mdRow: 0,
          mdCol: 10,
          desiredColumn: 5,
        },
      );
    });

    it("lands at col 0 on an empty MdRow's blank ScreenRow", () => {
      // "alpha "
      // "beta "
      // "[g]amma"
      // ""
      // "one "
      // "two"
      //   down lands on the blank MdRow 1
      assert.deepEqual(
        move("down", { mdCursor: { mdRow: 0, mdCol: 11, desiredColumn: 3 } }),
        {
          mdRow: 1,
          mdCol: 0,
          desiredColumn: 3,
        },
      );
    });

    it("clamps at the Document's last ScreenRow", () => {
      // "one "
      // "tw[o]"
      //   down on the last ScreenRow stays on "o"
      assert.deepEqual(
        move("down", { mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 } }),
        {
          mdRow: 2,
          mdCol: 4,
          desiredColumn: 0,
        },
      );
    });

    it("crosses an ScreenRow break within the MdRow", () => {
      // "a[l]pha "
      // "beta "
      // "gamma"
      //   →
      // "alpha "
      // "b[e]ta "
      // "gamma"
      assert.deepEqual(
        move("down", { mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 } }),
        {
          mdRow: 0,
          mdCol: 7,
          desiredColumn: 1,
        },
      );
    });

    it("crosses a hard ScreenRow break inside an MdRow's token", () => {
      // "a[b]cd"
      // "efgh"
      // " ij"
      //   →
      // "abcd"
      // "e[f]gh"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "down",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 1 },
      );
    });

    it("keeps desiredColumn unclamped when it clamps at the Document's last ScreenRow", () => {
      // "one "
      // "t[w]o"
      //   → desiredColumn 9 kept
      // "one "
      // "tw[o]"
      assert.deepEqual(
        move("down", { mdCursor: { mdRow: 2, mdCol: 5, desiredColumn: 9 } }),
        {
          mdRow: 2,
          mdCol: 6,
          desiredColumn: 9,
        },
      );
    });

    it("lands at col 0 on a trailing empty MdRow", () => {
      // "a[b]"
      // ""
      //   down lands on the trailing empty MdRow at col 0, desiredColumn 3 kept
      assert.deepEqual(
        moveOn(TRAILING_BLANK_LINES, {
          motion: "down",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 3 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 3 },
      );
    });
  });

  describe("when moving up by ScreenRow", () => {
    it("clamps at the Document's first ScreenRow", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   up on the first ScreenRow stays at md (0,0)
      assert.deepEqual(
        move("up", { mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 } }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("crosses an MdRow boundary onto the previous MdRow's last ScreenRow", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      //   up from "one " lands on the blank MdRow 1
      assert.deepEqual(
        move("up", { mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 } }),
        {
          mdRow: 1,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("crosses an ScreenRow break within the MdRow", () => {
      // "alpha "
      // "b[e]ta "
      // "gamma"
      //   →
      // "a[l]pha "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("up", { mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 1 } }),
        {
          mdRow: 0,
          mdCol: 1,
          desiredColumn: 1,
        },
      );
    });

    it("lands at desiredColumn on the previous ScreenRow", () => {
      // "one "
      // "tw[o]"
      //   → desiredColumn 5 kept
      // "one[ ]"
      // "two"
      assert.deepEqual(
        move("up", { mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 5 } }),
        {
          mdRow: 2,
          mdCol: 3,
          desiredColumn: 5,
        },
      );
    });

    it("keeps desiredColumn unclamped when a short ScreenRow clamps it", () => {
      // "one "
      // "tw[o]"
      //   → desiredColumn 9 kept
      // "one[ ]"
      // "two"
      assert.deepEqual(
        move("up", { mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 9 } }),
        {
          mdRow: 2,
          mdCol: 3,
          desiredColumn: 9,
        },
      );
    });

    it("crosses a blank MdRow to the MdRow above", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // "[ ]"
      //   up from the blank MdRow lands on "gamma" col 2, desiredColumn 2 kept
      assert.deepEqual(
        move("up", { mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 2 } }),
        {
          mdRow: 0,
          mdCol: 13,
          desiredColumn: 2,
        },
      );
    });

    it("crosses a hard ScreenRow break inside an MdRow's token", () => {
      // "abcd"
      // "ef[g]h"
      // " ij"
      //   →
      // "ab[c]d"
      // "efgh"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "up",
          mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });
  });

  describe("when moving left", () => {
    it("crosses an ScreenRow break to the previous ScreenRow's last MdCell", () => {
      // "alpha "
      // "[b]eta "
      // "gamma"
      //   → desiredColumn 5
      // "alpha[ ]"
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("left", { mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 0 } }),
        {
          mdRow: 0,
          mdCol: 5,
          desiredColumn: 5,
        },
      );
    });

    it("clamps at the MdRow's first MdCell", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   left at col 0 stays
      assert.deepEqual(
        move("left", { mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 } }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("steps one MdCell within the final ScreenRow, setting desiredColumn", () => {
      // "alpha "
      // "beta "
      // "ga[m]ma"
      //   → desiredColumn 1
      // "alpha "
      // "beta "
      // "g[a]mma"
      assert.deepEqual(
        move("left", { mdCursor: { mdRow: 0, mdCol: 13, desiredColumn: 5 } }),
        {
          mdRow: 0,
          mdCol: 12,
          desiredColumn: 1,
        },
      );
    });

    it("crosses the last ScreenRow break of a wrapped MdRow", () => {
      // "alpha "
      // "beta "
      // "[g]amma"
      //   → desiredColumn 4
      // "alpha "
      // "beta[ ]"
      // "gamma"
      assert.deepEqual(
        move("left", { mdCursor: { mdRow: 0, mdCol: 11, desiredColumn: 0 } }),
        {
          mdRow: 0,
          mdCol: 10,
          desiredColumn: 4,
        },
      );
    });

    it("crosses a hard ScreenRow break inside an MdRow's token", () => {
      // "abcd"
      // "[e]fgh"
      // " ij"
      //   → desiredColumn 3
      // "abc[d]"
      // "efgh"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "left",
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 3, desiredColumn: 3 },
      );
    });

    it("stays at col 0 on an empty MdRow", () => {
      // "  deep"
      // "   "
      // "[ ]"
      //   left on the empty MdRow stays at md (2,0)
      assert.deepEqual(
        moveIndented("left", { mdRow: 2, mdCol: 0, desiredColumn: 0 }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("does not cross into the previous MdRow from an MdRow's first MdCell", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      //   left from "one " col 0 stays
      assert.deepEqual(
        move("left", { mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 } }),
        {
          mdRow: 2,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });
  });

  describe("when moving right", () => {
    it("crosses an ScreenRow break to the next ScreenRow's first MdCell", () => {
      // "alpha[ ]"
      // "beta "
      // "gamma"
      //   → desiredColumn 0
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("right", { mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 5 } }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("clamps at the MdRow's last MdCell, setting desiredColumn to the landed screen column", () => {
      // "alpha "
      // "beta "
      // "gamm[a]"
      //   right at the last MdCell stays, desiredColumn 4
      assert.deepEqual(
        move("right", { mdCursor: { mdRow: 0, mdCol: 15, desiredColumn: 9 } }),
        {
          mdRow: 0,
          mdCol: 15,
          desiredColumn: 4,
        },
      );
    });

    it("stays at col 0 on an empty MdRow", () => {
      // "  deep"
      // "   "
      // "[ ]"
      //   right on the empty MdRow stays at md (2,0)
      assert.deepEqual(
        moveIndented("right", { mdRow: 2, mdCol: 0, desiredColumn: 0 }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("steps one MdCell within a ScreenRow, setting desiredColumn", () => {
      // "alpha "
      // "beta "
      // "g[a]mma"
      //   → desiredColumn 2
      // "alpha "
      // "beta "
      // "ga[m]ma"
      assert.deepEqual(
        move("right", { mdCursor: { mdRow: 0, mdCol: 12, desiredColumn: 0 } }),
        {
          mdRow: 0,
          mdCol: 13,
          desiredColumn: 2,
        },
      );
    });

    it("crosses the last ScreenRow break of a wrapped MdRow", () => {
      // "alpha "
      // "beta[ ]"
      // "gamma"
      //   → desiredColumn 0
      // "alpha "
      // "beta "
      // "[g]amma"
      assert.deepEqual(
        move("right", { mdCursor: { mdRow: 0, mdCol: 10, desiredColumn: 4 } }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("crosses a hard ScreenRow break inside an MdRow's token", () => {
      // "abc[d]"
      // "efgh"
      // " ij"
      //   → desiredColumn 0
      // "abcd"
      // "[e]fgh"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "right",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 4, desiredColumn: 0 },
      );
    });

    it("stays at the MdCell of a single-MdCell MdRow", () => {
      // "      "
      // "deep"
      // "      "
      // "[x]"
      //   right on a one-MdCell MdRow stays, desiredColumn 0
      assert.deepEqual(
        moveOn(WRAPPED_INDENT_LINES, {
          cols: 6,
          motion: "right",
          mdCursor: { mdRow: 1, mdCol: 6, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 6, desiredColumn: 0 },
      );
    });
  });

  describe("when jumping within the MdRow", () => {
    it("takes 0 to the current ScreenRow's first MdCell, not the MdRow's", () => {
      // "alpha "
      // "b[e]ta "
      // "gamma"
      //   → desiredColumn 0
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("line-start", {
          mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 1 },
        }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("takes ^ to the first non-blank MdCell", () => {
      // "[ ] deep"
      //   → desiredColumn 2
      // "  [d]eep"
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes ^ to the last MdCell of an all-blank MdRow", () => {
      // "[ ]  "
      //   → desiredColumn 2
      // "  [ ]"
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          mdRow: 1,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes ^ to col 0 of an empty MdRow", () => {
      // "[ ]" (empty MdRow)
      //   ^ stays at md (2,0)
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          mdRow: 2,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes $ to the current ScreenRow's last MdCell, not the MdRow's", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   → desiredColumn 5
      // "alpha[ ]"
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("line-end", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 5,
          desiredColumn: 5,
        },
      );
    });

    it("takes 0 from a later ScreenRow to that ScreenRow's first MdCell", () => {
      // "alpha "
      // "beta "
      // "g[a]mma"
      //   → desiredColumn 0
      // "alpha "
      // "beta "
      // "[g]amma"
      assert.deepEqual(
        move("line-start", {
          mdCursor: { mdRow: 0, mdCol: 12, desiredColumn: 4 },
        }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("takes ^ to col 0 when the MdRow starts with a non-blank", () => {
      // "one "
      // "tw[o]"
      //   → desiredColumn 0
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("line-first-non-blank", {
          mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
        }),
        {
          mdRow: 2,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes ^ past a ScreenRow break to the first non-blank's screen column", () => {
      // "[ ]     "
      // "deep"
      //   → desiredColumn 0
      // "      "
      // "[d]eep"
      assert.deepEqual(
        moveOn(WRAPPED_INDENT_LINES, {
          cols: 6,
          motion: "line-first-non-blank",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("takes $ to the last MdCell of an all-blank MdRow", () => {
      // "[ ]  "
      //   → desiredColumn 2
      // "  [ ]"
      assert.deepEqual(
        moveOn(ALL_BLANK_LINES, {
          motion: "line-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes $ to col 0 of an empty MdRow", () => {
      // "[ ]" (empty MdRow)
      //   $ stays at md (2,0)
      assert.deepEqual(
        moveIndented("line-end", { mdRow: 2, mdCol: 0, desiredColumn: 0 }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes $ to the current ScreenRow's last MdCell of a hard-broken MdRow", () => {
      // "[a]bcd"
      // "efgh"
      // " ij"
      //   → desiredColumn 3
      // "abc[d]"
      // "efgh"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "line-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 3, desiredColumn: 3 },
      );
    });
  });

  describe("when moving by word", () => {
    it("takes w to the first MdCell of the next word", () => {
      // "[a]lpha beta gamma"
      //   → desiredColumn 0
      // "alpha [b]eta gamma"
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("stops w at each empty MdRow it crosses", () => {
      // "alpha "
      // "beta "
      // "[g]amma"
      // ""
      // "one "
      // "two"
      //   → desiredColumn 0
      // "alpha "
      // "beta "
      // "gamma"
      // "[ ]"
      // "one "
      // "two"
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 0, mdCol: 11, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
      // a second w moves on past two empty MdRows in a row, stopping on the next
      // "ab"
      // "[ ]"
      // ""
      // "cd"
      //   → desiredColumn 0
      // "ab"
      // ""
      // "[ ]"
      // "cd"
      assert.deepEqual(
        moveOn(TWO_BLANK_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps w at the Document's last MdCell", () => {
      // "one "
      // "[t]wo"
      //   → desiredColumn 2
      // "one "
      // "tw[o]"
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
        }),
        {
          mdRow: 2,
          mdCol: 6,
          desiredColumn: 2,
        },
      );
    });

    it("takes b to the first MdCell of the previous word across MdRows", () => {
      // "gamma"
      // ""
      // "[o]ne two"
      //   → mdRow 0, desiredColumn 0
      // "[g]amma"
      assert.deepEqual(
        move("word-back", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("clamps b at the Document's first MdCell", () => {
      // "[a]lpha beta gamma"
      //   b at the Document's first MdCell stays
      assert.deepEqual(
        move("word-back", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes e to the last MdCell of the current word", () => {
      // "[a]lpha beta gamma"
      //   → desiredColumn 4
      // "alph[a] beta gamma"
      assert.deepEqual(
        move("word-end", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 4,
          desiredColumn: 4,
        },
      );
    });

    it("takes e from a blank to the last MdCell of the next word", () => {
      // "alpha[ ]beta gamma"
      //   → desiredColumn 3
      // "alpha bet[a] gamma"
      assert.deepEqual(
        move("word-end", {
          mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 5 },
        }),
        {
          mdRow: 0,
          mdCol: 9,
          desiredColumn: 3,
        },
      );
    });

    it("takes w from a blank to the next word", () => {
      // "alpha[ ]beta gamma"
      //   → desiredColumn 0
      // "alpha [b]eta gamma"
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 5 },
        }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("takes w from an empty MdRow across it to the next word", () => {
      // "gamma"
      // "[ ]"
      // "one two"
      //   → desiredColumn 0
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 2,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes b across an empty MdRow to the previous word", () => {
      // "gamma"
      // "[ ]"
      // "one two"
      //   → mdRow 0, desiredColumn 0
      // "[g]amma"
      assert.deepEqual(
        move("word-back", {
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("clamps e at the Document's last MdCell", () => {
      // "[ ]  " (mdRow 1, all blank)
      // "" (mdRow 2)
      //   → desiredColumn 2
      // "  [ ]"
      assert.deepEqual(
        moveIndented("word-end", { mdRow: 1, mdCol: 0, desiredColumn: 0 }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("stays put on a trailing empty MdRow when w finds no word", () => {
      // "ab"
      // "[ ]"
      //   w on the trailing empty MdRow stays at md (1,0)
      assert.deepEqual(
        moveOn(TRAILING_BLANK_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("stays put on a leading empty MdRow when b finds no word", () => {
      // "[ ]"
      // "ab"
      //   b on the leading empty MdRow stays at md (0,0)
      assert.deepEqual(
        moveOn(LEADING_BLANK_LINES, {
          motion: "word-back",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes w from a word's last MdCell to the next word", () => {
      // "alph[a] beta gamma"
      //   → desiredColumn 0
      // "alpha [b]eta gamma"
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 4 },
        }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("takes w from a trailing blank to the next MdRow's word", () => {
      // "ab [ ]"
      // "cd"
      //   → desiredColumn 0
      // "ab  "
      // "[c]d"
      assert.deepEqual(
        moveOn(TRAILING_SPACES_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes w from a hard-broken word to the next word across its ScreenRow break", () => {
      // "a[b]cd"
      // "efgh"
      // " ij"
      //   → desiredColumn 1
      // "abcd"
      // "efgh"
      // " [i]j"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 9, desiredColumn: 1 },
      );
    });

    it("clamps w at the Document's last MdCell inside a hard-broken MdRow", () => {
      // "abcd"
      // "efgh"
      // " [i]j"
      //   → desiredColumn 2
      // "abcd"
      // "efgh"
      // " i[j]"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 9, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 10, desiredColumn: 2 },
      );
    });

    it("clamps w at the Document's last MdCell on an all-blank MdRow", () => {
      // "[ ]  "
      //   → desiredColumn 2
      // "  [ ]"
      assert.deepEqual(
        moveOn(ALL_BLANK_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes b from a word's middle MdCell to its first MdCell", () => {
      // "alpha "
      // "beta "
      // "gam[m]a"
      //   → desiredColumn 0
      // "alpha "
      // "beta "
      // "[g]amma"
      assert.deepEqual(
        move("word-back", {
          mdCursor: { mdRow: 0, mdCol: 13, desiredColumn: 2 },
        }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("takes b from a blank to the previous word's first MdCell", () => {
      // "alpha[ ]beta gamma"
      //   → desiredColumn 0
      // "[a]lpha "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("word-back", {
          mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 5 },
        }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes b across a blank MdRow's trailing blanks to the previous word", () => {
      // "ab  "
      // "[c]d"
      //   → desiredColumn 0
      // "[a]b  "
      // "cd"
      assert.deepEqual(
        moveOn(TRAILING_SPACES_LINES, {
          motion: "word-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes b from a hard-broken word's second ScreenRow to the previous word", () => {
      // "abcd"
      // "efgh"
      // " [i]j"
      //   → desiredColumn 0
      // "[a]bcd"
      // "efgh"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "word-back",
          mdCursor: { mdRow: 0, mdCol: 9, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps b at the Document's first MdCell on an all-blank MdRow", () => {
      // "  [ ]"
      //   → desiredColumn 0
      // "[ ]  "
      assert.deepEqual(
        moveOn(ALL_BLANK_LINES, {
          motion: "word-back",
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes e from a word's middle MdCell to its last MdCell", () => {
      // "alpha "
      // "b[e]ta "
      // "gamma"
      //   → desiredColumn 3
      // "alpha "
      // "bet[a] "
      // "gamma"
      assert.deepEqual(
        move("word-end", {
          mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 1 },
        }),
        {
          mdRow: 0,
          mdCol: 9,
          desiredColumn: 3,
        },
      );
    });

    it("repeats e from a word's last MdCell to the next word's last MdCell", () => {
      // "alph[a] "
      // "beta "
      // "gamma"
      //   → desiredColumn 3
      // "alpha "
      // "bet[a] "
      // "gamma"
      assert.deepEqual(
        move("word-end", {
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 4 },
        }),
        {
          mdRow: 0,
          mdCol: 9,
          desiredColumn: 3,
        },
      );
    });

    it("repeats e across a Line to the next Line's word's last MdCell", () => {
      // "gamma"
      // "[ ]"
      // "one two"
      //   → desiredColumn 2
      // "gamma"
      // " "
      // "on[e] two"
      assert.deepEqual(
        move("word-end", {
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 2,
          mdCol: 2,
          desiredColumn: 2,
        },
      );
    });

    it("stays at the Document's last MdCell when e repeats on it", () => {
      // "gamma"
      // " "
      // "one tw[o]"
      //   → stays at md (2,6), desiredColumn 2
      assert.deepEqual(
        move("word-end", {
          mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 6 },
        }),
        {
          mdRow: 2,
          mdCol: 6,
          desiredColumn: 2,
        },
      );
    });

    it("takes e from a trailing blank to the next MdRow's word", () => {
      // "ab[ ] "
      // "cd"
      //   → desiredColumn 1
      // "ab  "
      // "c[d]"
      assert.deepEqual(
        moveOn(TRAILING_SPACES_LINES, {
          motion: "word-end",
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 1, mdCol: 1, desiredColumn: 1 },
      );
    });

    it("takes e to the last MdCell of a hard-broken word", () => {
      // "a[b]cd"
      // "efgh"
      // " ij"
      //   → desiredColumn 3
      // "abcd"
      // "efg[h]"
      // " ij"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "word-end",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 3 },
      );
    });

    it("stays put on a trailing empty MdRow when e finds no word", () => {
      // "ab"
      // "[ ]"
      //   e on the trailing empty MdRow stays at md (1,0)
      assert.deepEqual(
        moveOn(TRAILING_BLANK_LINES, {
          motion: "word-end",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes w from a keyword to the punctuation Word after it", () => {
      // "fo[o](bar)"
      //   → desiredColumn 3
      // "foo[(]bar)"
      assert.deepEqual(
        moveOn(PUNCTUATION_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 3, desiredColumn: 3 },
      );
    });

    it("takes w from a punctuation Word to the keyword after it", () => {
      // "foo[(]bar)"
      //   → desiredColumn 4
      // "foo([b]ar)"
      assert.deepEqual(
        moveOn(PUNCTUATION_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 4, desiredColumn: 4 },
      );
    });

    it("takes e to the last MdCell of a punctuation Word", () => {
      // "[-]->x"
      //   → desiredColumn 2
      // "--[-]x"
      assert.deepEqual(
        moveOn(ARROW_LINES, {
          motion: "word-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes w across a punctuation Word to the keyword after it", () => {
      // "[-]->x"
      //   → desiredColumn 3
      // "-->[x]"
      assert.deepEqual(
        moveOn(ARROW_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 3, desiredColumn: 3 },
      );
    });

    it("takes b to the first MdCell of a punctuation Word", () => {
      // "-->[x]"
      //   → desiredColumn 0
      // "[-]->x"
      assert.deepEqual(
        moveOn(ARROW_LINES, {
          motion: "word-back",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes e to the last MdCell of a keyword that meets punctuation", () => {
      // "foo(b[a]r)"
      //   → desiredColumn 6
      // "foo(ba[r])"
      assert.deepEqual(
        moveOn(PUNCTUATION_LINES, {
          motion: "word-end",
          mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 5 },
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 6 },
      );
    });

    it("keeps a digit and an underscore inside the keyword Word", () => {
      // "[a]_1 b"
      //   → desiredColumn 4
      // "a_1 [b]"
      assert.deepEqual(
        moveOn(KEYWORD_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 4, desiredColumn: 4 },
      );
    });

    it("treats a non-digit number as punctuation", () => {
      // "[x]½y"
      //   → desiredColumn 1
      // "x[½]y"
      assert.deepEqual(
        moveOn(HALF_LINES, {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
    });
    it("takes ge from a Word's middle MdCell to the previous Word's last MdCell", () => {
      // "alpha "
      // "b[e]ta "
      // "gamma"
      //   → desiredColumn 4
      // "alph[a] "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("word-end-back", {
          mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 4, desiredColumn: 4 },
      );
    });

    it("takes ge from a Word's first MdCell to the previous Word's last MdCell", () => {
      // "alpha "
      // "[b]eta "
      // "gamma"
      //   → desiredColumn 4
      // "alph[a] "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("word-end-back", {
          mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 4, desiredColumn: 4 },
      );
    });

    it("takes ge across a blank MdRow to the previous Word's last MdCell", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      //   → desiredColumn 4
      // "alpha "
      // "beta "
      // "gamm[a]"
      // ""
      // "one "
      // "two"
      assert.deepEqual(
        move("word-end-back", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 15, desiredColumn: 4 },
      );
    });

    it("clamps ge at the Document's first MdCell", () => {
      // "a[l]pha beta gamma"
      //   → desiredColumn 0
      // "[a]lpha beta gamma"
      assert.deepEqual(
        move("word-end-back", {
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("repeats ge with a count, moving two Words back", () => {
      // "alpha "
      // "beta "
      // "gam[m]a"
      //   2ge → desiredColumn 4
      // "alph[a] "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("word-end-back", {
          mdCursor: { mdRow: 0, mdCol: 13, desiredColumn: 2 },
          count: 2,
        }),
        { mdRow: 0, mdCol: 4, desiredColumn: 4 },
      );
    });

    it("stops a ge count at the Document's first MdCell", () => {
      // "alpha "
      // "b[e]ta "
      // "gamma"
      //   9ge → desiredColumn 0
      // "[a]lpha "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("word-end-back", {
          mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 1 },
          count: 9,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes ge from a keyword to the previous punctuation Word's last MdCell", () => {
      // "foo([b]ar)"
      //   → desiredColumn 3
      // "foo[(]bar)"
      assert.deepEqual(
        moveOn(PUNCTUATION_LINES, {
          motion: "word-end-back",
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 4 },
        }),
        { mdRow: 0, mdCol: 3, desiredColumn: 3 },
      );
    });

    it("takes ge from a punctuation Word to the previous keyword Word's last MdCell", () => {
      // "foo[(]bar)"
      //   → desiredColumn 2
      // "fo[o](bar)"
      assert.deepEqual(
        moveOn(PUNCTUATION_LINES, {
          motion: "word-end-back",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes ge across a multi-cell punctuation Word to its last MdCell", () => {
      // "-->[x]"
      //   → desiredColumn 2
      // "--[-]x"
      assert.deepEqual(
        moveOn(ARROW_LINES, {
          motion: "word-end-back",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes ge from a blank MdCell to the previous Word's last MdCell", () => {
      // "ab[ ] "
      // "cd"
      //   → desiredColumn 1
      // "a[b]  "
      // "cd"
      assert.deepEqual(
        moveOn(TRAILING_SPACES_LINES, {
          motion: "word-end-back",
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
    });

    it("takes ge from an MdRow's first MdCell across trailing blanks to the previous Word", () => {
      // "ab  "
      // "[c]d"
      //   → desiredColumn 1
      // "a[b]  "
      // "cd"
      assert.deepEqual(
        moveOn(TRAILING_SPACES_LINES, {
          motion: "word-end-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
    });
  });

  describe("when moving by WORD", () => {
    it("takes W to the first MdCell of the next WORD, punctuation joining it", () => {
      // "[f]oo(bar) baz"
      // "qux"
      //   → desiredColumn 0
      // "foo(bar) [b]az"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 9, desiredColumn: 9 },
      );
    });

    it("stops W at each empty MdRow it crosses", () => {
      // "[a]b"
      // ""
      // ""
      // "cd"
      //   → desiredColumn 0
      // "ab"
      // "[ ]"
      // ""
      // "cd"
      assert.deepEqual(
        moveOn(TWO_BLANK_LINES, {
          motion: "WORD-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps W at the Document's last MdCell", () => {
      // "foo(bar) baz"
      // "[q]ux"
      //   → desiredColumn 0
      // "foo(bar) baz"
      // "qu[x]"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-forward",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
          cols: 20,
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("joins markup glyphs to the WORD beside them, blanks alone separating WORDs", () => {
      // "[*]*ab** cd"
      //   → desiredColumn 0
      // "**ab** [c]d"
      assert.deepEqual(
        moveOn(MARKUP_LINES, {
          motion: "WORD-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      );
      // "[*]*ab** cd"
      //   → desiredColumn 0
      // "**ab*[*] cd"
      assert.deepEqual(
        moveOn(MARKUP_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
    });

    it("takes B from a WORD's middle to its first MdCell", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   → desiredColumn 2
      // "foo(bar) baz"
      // "[q]ux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-back",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes B across an MdRow to the previous WORD's first MdCell", () => {
      // "foo(bar) baz"
      // "[q]ux"
      //   → desiredColumn 0
      // "foo(bar) [b]az"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 9, desiredColumn: 9 },
      );
    });

    it("takes B across empty MdRows to the previous WORD's first MdCell", () => {
      // "ab"
      // ""
      // ""
      // "[c]d"
      //   → desiredColumn 0
      // "[a]b"
      // ""
      // ""
      // "cd"
      assert.deepEqual(
        moveOn(TWO_BLANK_LINES, {
          motion: "WORD-back",
          mdCursor: { mdRow: 3, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps B at the Document's first MdCell", () => {
      // "foo([b]ar) baz"
      // "qux"
      //   → desiredColumn 4
      // "[f]oo(bar) baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-back",
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 4 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes E to the last MdCell of the current WORD", () => {
      // "[f]oo(bar) baz"
      // "qux"
      //   → desiredColumn 0
      // "foo(bar)[)] baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      );
    });

    it("takes E across a blank to the next WORD's last MdCell", () => {
      // "foo(bar) [b]az"
      // "qux"
      //   → desiredColumn 9
      // "foo(bar) ba[z]"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 0, mdCol: 9, desiredColumn: 9 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 11, desiredColumn: 11 },
      );
    });

    it("takes E across an MdRow to the next WORD's last MdCell", () => {
      // "foo(bar) ba[z]"
      // "qux"
      //   → desiredColumn 11
      // "foo(bar) baz"
      // "qu[x]"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 0, mdCol: 11, desiredColumn: 11 },
          cols: 20,
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes gE to the last MdCell of the previous WORD", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   → desiredColumn 2
      // "foo(bar) ba[z]"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end-back",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 11, desiredColumn: 11 },
      );
    });

    it("takes gE from a WORD's first MdCell to the previous WORD's last MdCell", () => {
      // "foo(bar) [b]az"
      // "qux"
      //   → desiredColumn 9
      // "foo(bar)[)] baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end-back",
          mdCursor: { mdRow: 0, mdCol: 9, desiredColumn: 9 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      );
    });

    it("takes gE across empty MdRows to the previous WORD's last MdCell", () => {
      // "ab"
      // ""
      // ""
      // "[c]d"
      //   → desiredColumn 0
      // "a[b]"
      // ""
      // ""
      // "cd"
      assert.deepEqual(
        moveOn(TWO_BLANK_LINES, {
          motion: "WORD-end-back",
          mdCursor: { mdRow: 3, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
    });

    it("clamps gE at the Document's first MdCell", () => {
      // "foo([b]ar) baz"
      // "qux"
      //   → desiredColumn 4
      // "[f]oo(bar) baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end-back",
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 4 },
          cols: 20,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("repeats W with a count", () => {
      // "[f]oo(bar) baz"
      // "qux"
      //   2W → desiredColumn 0
      // "foo(bar) baz"
      // "[q]ux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
          count: 2,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("stops a W count at the last step that could move", () => {
      // "[f]oo(bar) baz"
      // "qux"
      //   5W → desiredColumn 0
      // "foo(bar) baz"
      // "qu[x]"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
          count: 5,
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("repeats B with a count", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   2B → desiredColumn 2
      // "foo(bar) [b]az"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-back",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
          count: 2,
        }),
        { mdRow: 0, mdCol: 9, desiredColumn: 9 },
      );
    });

    it("repeats E with a count", () => {
      // "[f]oo(bar) baz"
      // "qux"
      //   2E → desiredColumn 0
      // "foo(bar) ba[z]"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
          count: 2,
        }),
        { mdRow: 0, mdCol: 11, desiredColumn: 11 },
      );
    });

    it("repeats gE with a count", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   2gE → desiredColumn 2
      // "foo(bar)[)] baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end-back",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
          count: 2,
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      );
    });

    it("stops a gE count at the last step that could move", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   9gE → desiredColumn 2
      // "[f]oo(bar) baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end-back",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
          count: 9,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("stops a B count at the Document's first MdCell", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   9B → desiredColumn 2
      // "[f]oo(bar) baz"
      // "qux"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-back",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
          count: 9,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("stops an E count at the Document's last MdCell", () => {
      // "[f]oo(bar) baz"
      // "qux"
      //   9E → desiredColumn 0
      // "foo(bar) baz"
      // "qu[x]"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          cols: 20,
          count: 9,
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("clamps E at the Document's last MdCell", () => {
      // "foo(bar) baz"
      // "qu[x]"
      //   → desiredColumn 2
      // "foo(bar) baz"
      // "qu[x]"
      assert.deepEqual(
        moveOn(WORD_LINES, {
          motion: "WORD-end",
          mdCursor: { mdRow: 1, mdCol: 2, desiredColumn: 2 },
          cols: 20,
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });
  });

  describe("when moving by paragraph", () => {
    it("takes } to the blank MdRow closing the paragraph, at column 0", () => {
      // "ab"
      // ""
      // "cd"
      // "e[f]"
      // ""
      // "gh"
      //   → desiredColumn 0
      // "ab"
      // ""
      // "cd"
      // "ef"
      // "[ ]"
      // "gh"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-forward",
          mdCursor: { mdRow: 3, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 4, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("reaches the following blank MdRow from a blank MdRow", () => {
      // "ab"
      // "[ ]"
      // "cd"
      // "ef"
      // ""
      // "gh"
      //   → desiredColumn 0
      // "ab"
      // ""
      // "cd"
      // "ef"
      // "[ ]"
      // "gh"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-forward",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 4, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes { to the previous blank MdRow, at column 0", () => {
      // "ab"
      // ""
      // "cd"
      // "e[f]"
      // ""
      // "gh"
      //   → desiredColumn 0
      // "ab"
      // "[ ]"
      // "cd"
      // "ef"
      // ""
      // "gh"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-back",
          mdCursor: { mdRow: 3, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("counts an all-blank MdRow as blank", () => {
      // "[a]b"
      // "  "
      // "cd"
      //   → desiredColumn 0
      // "ab"
      // "[ ]"
      // "cd"
      assert.deepEqual(
        moveOn([lineOf("ab"), lineOf("  "), lineOf("cd")], {
          motion: "paragraph-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps } at the Document's last MdRow and { at its first", () => {
      // "ab"
      // ""
      // "cd"
      // "ef"
      // "[ ]"
      // "gh"
      //   → desiredColumn 0
      // "ab"
      // ""
      // "cd"
      // "ef"
      // ""
      // "[g]h"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-forward",
          mdCursor: { mdRow: 4, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 5, mdCol: 0, desiredColumn: 0 },
      );
      // "ab"
      // "[ ]"
      // "cd"
      // "ef"
      // ""
      // "gh"
      //   → desiredColumn 0
      // "[a]b"
      // ""
      // "cd"
      // "ef"
      // ""
      // "gh"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("steps a count's paragraphs", () => {
      // "[a]b"
      // ""
      // "cd"
      // "ef"
      // ""
      // "gh"
      //   → desiredColumn 0
      // "ab"
      // ""
      // "cd"
      // "ef"
      // "[ ]"
      // "gh"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          count: 2,
        }),
        { mdRow: 4, mdCol: 0, desiredColumn: 0 },
      );
      // "ab"
      // ""
      // "cd"
      // "ef"
      // ""
      // "[g]h"
      //   → desiredColumn 0
      // "ab"
      // "[ ]"
      // "cd"
      // "ef"
      // ""
      // "gh"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-back",
          mdCursor: { mdRow: 5, mdCol: 0, desiredColumn: 0 },
          count: 2,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("stops a count at the last paragraph it can reach", () => {
      // "[a]b"
      // ""
      // "cd"
      // "ef"
      // ""
      // "gh"
      //   → desiredColumn 0
      // "ab"
      // ""
      // "cd"
      // "ef"
      // ""
      // "[g]h"
      assert.deepEqual(
        moveOn(PARAGRAPH_LINES, {
          motion: "paragraph-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          count: 9,
        }),
        { mdRow: 5, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when moving by sentence", () => {
    it("takes ) to the first non-blank MdCell of the next Sentence, crossing MdRows", () => {
      // "O[n]e. Two! Three?"
      // "Next one. Last"
      //   → desiredColumn 5
      // "One. [T]wo! Three?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
      // "One. Two! Th[r]ee?"
      // "Next one. Last"
      //   → desiredColumn 0
      // "One. Two! Three?"
      // "[N]ext one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 12, desiredColumn: 2 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes ( to the first non-blank MdCell of the current Sentence, or of the previous one when already there", () => {
      // "One[.] Two! Three?"
      // "Next one. Last"
      //   → desiredColumn 0
      // "[O]ne. Two! Three?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
      // "One. Two! [T]hree?"
      // "Next one. Last"
      //   → desiredColumn 5
      // "One. [T]wo! Three?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 10, desiredColumn: 10 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
      // "One. Two! Three?"
      // "[N]ext one. Last"
      //   → desiredColumn 10
      // "One. Two! [T]hree?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 10, desiredColumn: 10 },
      );
      // "One.[ ]Two! Three?"
      // "Next one. Last"
      //   → desiredColumn 0
      // "[O]ne. Two! Three?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 4 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("lands on the first non-blank MdCell of an indented Sentence", () => {
      // "  [O]ne. Two!"
      //   → desiredColumn 7
      // "  One. [T]wo!"
      assert.deepEqual(
        moveOn([lineOf("  One. Two!")], {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      );
      // "  One. Tw[o]!"
      //   → desiredColumn 7
      // "  One. [T]wo!"
      assert.deepEqual(
        moveOn([lineOf("  One. Two!")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 9, desiredColumn: 9 },
        }),
        { mdRow: 0, mdCol: 7, desiredColumn: 7 },
      );
      // "  [O]ne. Two!"
      //   → desiredColumn 0
      // "[ ] One. Two!"
      assert.deepEqual(
        moveOn([lineOf("  One. Two!")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
      // "Prev."
      // "[ ] One. Two!"
      //   → desiredColumn 0
      // "[P]rev."
      // "  One. Two!"
      assert.deepEqual(
        moveOn([lineOf("Prev."), lineOf("  One. Two!")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes ) from the Document's leading blanks to its first Sentence", () => {
      // "[ ] One. Two!"
      //   → desiredColumn 2
      // "  [O]ne. Two!"
      assert.deepEqual(
        moveOn([lineOf("  One. Two!")], {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("clamps ( at the Document's first MdCell from its leading blanks", () => {
      // "[ ] One. Two!"
      //   → desiredColumn 0
      // "[ ] One. Two!"
      assert.deepEqual(
        moveOn([lineOf("  One. Two!")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("lands ) on the first Sentence from a blank MdRow before it", () => {
      // " [ ] "
      // "One. Two!"
      //   → desiredColumn 0
      // "   "
      // "[O]ne. Two!"
      assert.deepEqual(
        moveOn([lineOf("   "), lineOf("One. Two!")], {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("lands ( on the Document's start from a blank MdRow before the first Sentence", () => {
      // " [ ] "
      // "One. Two!"
      //   → desiredColumn 0
      // "[ ]  "
      // "One. Two!"
      assert.deepEqual(
        moveOn([lineOf("   "), lineOf("One. Two!")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("keeps a Sentence spanning MdRows whole for ( and )", () => {
      // "One two"
      // "[t]hree. Four"
      //   → desiredColumn 0
      // "[O]ne two"
      // "three. Four"
      assert.deepEqual(
        moveOn([lineOf("One two"), lineOf("three. Four")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
      // "One two"
      // "thr[e]e. Four"
      //   → desiredColumn 0
      // "[O]ne two"
      // "three. Four"
      assert.deepEqual(
        moveOn([lineOf("One two"), lineOf("three. Four")], {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 1, mdCol: 3, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
      // "One two"
      // "[t]hree. Four"
      //   → desiredColumn 7
      // "One two"
      // "three. [F]our"
      assert.deepEqual(
        moveOn([lineOf("One two"), lineOf("three. Four")], {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 7, desiredColumn: 7 },
      );
    });

    it("ends a Sentence at a terminator followed by closing cells then a blank or the end of the row", () => {
      // '[H]e said "Hi." Next'
      //   → desiredColumn 14
      // 'He said "Hi." [N]ext'
      assert.deepEqual(
        moveOn([lineOf('He said "Hi." Next')], {
          cols: 30,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 14, desiredColumn: 14 },
      );
      // "[H]i.) Next"
      //   → desiredColumn 5
      // "Hi.) [N]ext"
      assert.deepEqual(
        moveOn([lineOf("Hi.) Next")], {
          cols: 30,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
      // "[H]i.] Next"
      //   → desiredColumn 5
      // "Hi.] [N]ext"
      assert.deepEqual(
        moveOn([lineOf("Hi.] Next")], {
          cols: 30,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
      // "[H]i.' Next"
      //   → desiredColumn 5
      // "Hi.' [N]ext"
      assert.deepEqual(
        moveOn([lineOf("Hi.' Next")], {
          cols: 30,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
      // "[O]ne."
      // "Two"
      //   → desiredColumn 0
      // "One."
      // "[T]wo"
      assert.deepEqual(
        moveOn([lineOf("One."), lineOf("Two")], {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("does not end a Sentence at a . inside a run like https://x.y", () => {
      // "[S]ee https://x.y/z. Then"
      //   → desiredColumn 19
      // "See https://x.y/z. [T]hen"
      assert.deepEqual(
        moveOn([lineOf("See https://x.y/z. Then")], {
          cols: 30,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 19, desiredColumn: 19 },
      );
    });

    it("bounds a Sentence at a blank MdRow", () => {
      // "[A]lpha beta"
      // ""
      // ". Beta"
      //   → desiredColumn 0
      // "Alpha beta"
      // ""
      // "[.] Beta"
      assert.deepEqual(
        moveOn([lineOf("Alpha beta"), [], lineOf(". Beta")], {
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
      // "Alpha beta"
      // ""
      // "[.] Beta"
      //   → desiredColumn 2
      // "Alpha beta"
      // ""
      // ". [B]eta"
      assert.deepEqual(
        moveOn([lineOf("Alpha beta"), [], lineOf(". Beta")], {
          motion: "sentence-forward",
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 2, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("repeats the step with a count and resets the desired column", () => {
      // "[O]ne. Two! Three?"
      // "Next one. Last"
      //   → desiredColumn 10
      // "One. Two! [T]hree?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          count: 2,
        }),
        { mdRow: 0, mdCol: 10, desiredColumn: 10 },
      );
      // "One. Two! Three?"
      // "[N]ext one. Last"
      //   → desiredColumn 5
      // "One. [T]wo! Three?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
          count: 2,
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 5 },
      );
    });

    it("clamps ) at the Document's last MdCell and ( at its first", () => {
      // "One. Two! Three?"
      // "Next one. [L]ast"
      //   → desiredColumn 13
      // "One. Two! Three?"
      // "Next one. Las[t]"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-forward",
          mdCursor: { mdRow: 1, mdCol: 10, desiredColumn: 10 },
        }),
        { mdRow: 1, mdCol: 13, desiredColumn: 13 },
      );
      // "[O]ne. Two! Three?"
      // "Next one. Last"
      //   → desiredColumn 0
      // "[O]ne. Two! Three?"
      // "Next one. Last"
      assert.deepEqual(
        moveOn(SENTENCE_LINES, {
          cols: 20,
          motion: "sentence-back",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when moving by MdRow", () => {
    it("lands + and Enter on the first non-blank MdCell of the next MdRow", () => {
      // "a[b]"
      // "[ ]"
      // "  cd"
      //   → desiredColumn 0
      // "ab"
      // "[ ]"
      // "  cd"
      assert.deepEqual(
        moveOn([lineOf("ab"), [], lineOf("  cd")], {
          motion: "row-forward",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
      // "ab"
      // "[ ]"
      // "  cd"
      //   → desiredColumn 2
      // "ab"
      // ""
      // "  [c]d"
      assert.deepEqual(
        moveOn([lineOf("ab"), [], lineOf("  cd")], {
          motion: "row-forward",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 2, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("lands - on the first non-blank MdCell of the previous MdRow", () => {
      // "  cd"
      // "a[b]"
      //   → desiredColumn 2
      // "  [c]d"
      // "ab"
      assert.deepEqual(
        moveOn([lineOf("  cd"), lineOf("ab")], {
          motion: "row-back",
          mdCursor: { mdRow: 1, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("lands on the last MdCell of an all-blank MdRow and col 0 of an empty one", () => {
      // "a[b]"
      // "   "
      //   → desiredColumn 2
      // "ab"
      // "  [ ]"
      assert.deepEqual(
        moveOn([lineOf("ab"), lineOf("   ")], {
          motion: "row-forward",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
      // "a[b]"
      // "[ ]"
      //   → desiredColumn 0
      // "ab"
      // "[ ]"
      assert.deepEqual(
        moveOn([lineOf("ab"), []], {
          motion: "row-forward",
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps + and - at the Document's ends, landing on the boundary MdRow's first non-blank", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "tw[o]"
      //   → + clamps to the last MdRow's first non-blank, desiredColumn 0
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("row-forward", {
          mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 2 },
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
      // "al[p]ha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   → - clamps to the first MdRow's first non-blank, desiredColumn 0
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      assert.deepEqual(
        move("row-back", {
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("repeats + and - with a count, stopping at the Document's ends", () => {
      // "al[p]ha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   → 2+ lands on the last MdRow's first non-blank
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("row-forward", {
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
          count: 2,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
      // "al[p]ha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   → 9+ clamps on the last MdRow's first non-blank
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("row-forward", {
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
          count: 9,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "tw[o]"
      //   → 2- lands on the first MdRow's first non-blank
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      assert.deepEqual(
        move("row-back", {
          mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 2 },
          count: 2,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("lands g_ on the MdRow's last non-blank MdCell, resetting desiredColumn", () => {
      // "al[p]ha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   → g_ lands on the "gamma" ScreenRow's last cell at screen col 4
      // "alpha "
      // "beta "
      // "gamm[a]"
      assert.deepEqual(
        move("row-last-non-blank", {
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 15, desiredColumn: 4 },
      );
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      //   → g_ lands on "two"'s last cell at screen col 2
      // "one "
      // "tw[o]"
      assert.deepEqual(
        move("row-last-non-blank", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 2, mdCol: 6, desiredColumn: 2 },
      );
    });

    it("lands g_ on the MdRow's last MdCell when it is blank throughout", () => {
      // "ab"
      // "[ ]  "
      //   → the all-blank MdRow's last MdCell, desiredColumn 2
      // "ab"
      // "  [ ]"
      assert.deepEqual(
        moveOn([lineOf("ab"), lineOf("   ")], {
          motion: "row-last-non-blank",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
      // "ab"
      // "[ ]"
      //   → the empty MdRow at col 0, desiredColumn 0
      // "ab"
      // "[ ]"
      assert.deepEqual(
        moveOn([lineOf("ab"), []], {
          motion: "row-last-non-blank",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("drops a count on g_", () => {
      // "al[p]ha "
      // "beta "
      // "gamma"
      //   → 3g_ lands as one g_ does
      // "alpha "
      // "beta "
      // "gamm[a]"
      assert.deepEqual(
        move("row-last-non-blank", {
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
          count: 3,
        }),
        { mdRow: 0, mdCol: 15, desiredColumn: 4 },
      );
    });
  });

  describe("when jumping to the Document's ends", () => {
    it("takes gg to the first MdRow's first non-blank MdCell", () => {
      // "  deep"
      // "   "
      // "[ ]"
      //   → desiredColumn 2
      // "  [d]eep"
      assert.deepEqual(
        moveIndented("document-start", {
          mdRow: 2,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes G to the last MdRow's first non-blank MdCell", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   → mdRow 2, desiredColumn 0
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("document-end", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 2,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes gg from a later MdRow to the first MdRow's first non-blank", () => {
      // "one "
      // "tw[o]"
      //   → desiredColumn 0
      // "[a]lpha "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("document-start", {
          mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes gg to the first non-blank past a ScreenRow break", () => {
      // "      "
      // "deep"
      // "      "
      // "[x]"
      //   → desiredColumn 0
      // "      "
      // "[d]eep"
      assert.deepEqual(
        moveOn(WRAPPED_INDENT_LINES, {
          cols: 6,
          motion: "document-start",
          mdCursor: { mdRow: 1, mdCol: 6, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("takes G to the last MdRow's first non-blank past a ScreenRow break", () => {
      // "[ ]     "
      // "deep"
      // "      "
      // "x"
      //   → mdRow 1, desiredColumn 0
      // "      "
      // "[x]"
      assert.deepEqual(
        moveOn(WRAPPED_INDENT_LINES, {
          cols: 6,
          motion: "document-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("takes G to col 0 of a trailing empty MdRow", () => {
      // "[a]b"
      // ""
      //   → desiredColumn 0
      // "[ ]"
      assert.deepEqual(
        moveOn(TRAILING_BLANK_LINES, {
          motion: "document-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes G to the last MdCell of a trailing all-blank MdRow", () => {
      // "[x]"
      // "   "
      //   → the trailing all-blank MdRow's last MdCell, desiredColumn 2
      // "  [ ]"
      assert.deepEqual(
        moveOn([lineOf("x"), lineOf("   ")], {
          motion: "document-end",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 1, mdCol: 2, desiredColumn: 2 },
      );
    });
  });

  describe("when paging half a screen", () => {
    it("moves Ctrl-D floor(rows / 2) ScreenRows down, honouring desiredColumn", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   rows 6, half 3 → the blank MdRow 1
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 1,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-D at least one ScreenRow on a one-ScreenRow screen", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   rows 1, half 1 →
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 1,
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("clamps Ctrl-D at the Document's last ScreenRow", () => {
      // "one "
      // "[t]wo"
      //   Ctrl-D clamps at the last ScreenRow, desiredColumn 0
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 2,
          mdCol: 4,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-U floor(rows / 2) ScreenRows up", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "[t]wo"
      //   rows 6, half 3 →
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("half-page-up", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("clamps Ctrl-U at the Document's first ScreenRow", () => {
      // "alpha "
      // "[b]eta "
      // "gamma"
      //   Ctrl-U clamps at the first ScreenRow
      assert.deepEqual(
        move("half-page-up", {
          mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 0 },
        }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("rounds Ctrl-D floor(rows / 2) on an odd row count", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   rows 5, half 2 →
      // "alpha "
      // "beta "
      // "[g]amma"
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 5,
        }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-D at least one ScreenRow on a two-ScreenRow screen", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   rows 2, half 1 →
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 2,
        }),
        {
          mdRow: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("lands Ctrl-D at desiredColumn", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   rows 4, half 2, desiredColumn 5 →
      // "alpha "
      // "beta "
      // "gamm[a]"
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 5 },
          rows: 4,
        }),
        {
          mdRow: 0,
          mdCol: 15,
          desiredColumn: 5,
        },
      );
    });

    it("clamps Ctrl-D at the Document's last ScreenRow, keeping desiredColumn", () => {
      // "one "
      // "[t]wo"
      //   → desiredColumn 9 kept
      // "one "
      // "tw[o]"
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 9 },
        }),
        {
          mdRow: 2,
          mdCol: 6,
          desiredColumn: 9,
        },
      );
    });

    it("rounds Ctrl-U floor(rows / 2) on an odd row count", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "[t]wo"
      //   rows 5, half 2 →
      // "alpha "
      // "beta "
      // "[g]amma"
      assert.deepEqual(
        move("half-page-up", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
          rows: 5,
        }),
        {
          mdRow: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-U at least one ScreenRow on a one-ScreenRow screen", () => {
      // "alpha "
      // "[b]eta "
      // "gamma"
      //   rows 1, half 1 →
      // "[a]lpha "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("half-page-up", {
          mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 0 },
          rows: 1,
        }),
        {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("clamps Ctrl-U at the Document's first ScreenRow, keeping desiredColumn", () => {
      // "alpha "
      // "[b]eta "
      // "gamma"
      //   → desiredColumn 9 kept
      // "alpha[ ]"
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("half-page-up", {
          mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 9 },
        }),
        {
          mdRow: 0,
          mdCol: 5,
          desiredColumn: 9,
        },
      );
    });
  });

  describe("when paging a full screen", () => {
    it("moves Ctrl-F rows ScreenRows down, honouring desiredColumn", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   rows 2 → the same MdRow's last wrapped ScreenRow, desiredColumn 2
      // "alpha "
      // "beta "
      // "ga[m]ma"
      assert.deepEqual(
        move("page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 2 },
          rows: 2,
        }),
        {
          mdRow: 0,
          mdCol: 13,
          desiredColumn: 2,
        },
      );
    });

    it("moves Ctrl-B rows ScreenRows up", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "[t]wo"
      //   rows 4 → the wrapped "beta " ScreenRow, desiredColumn 0
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("page-up", {
          mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
          rows: 4,
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("clamps Ctrl-F at the Document's last ScreenRow, keeping desiredColumn", () => {
      // "one "
      // "[t]wo"
      //   rows 6 clamps at the last ScreenRow, desiredColumn 9 kept
      // "one "
      // "tw[o]"
      assert.deepEqual(
        move("page-down", {
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 9 },
        }),
        { mdRow: 2, mdCol: 6, desiredColumn: 9 },
      );
    });

    it("clamps Ctrl-B at the Document's first ScreenRow, keeping desiredColumn", () => {
      // "alpha "
      // "[b]eta "
      // "gamma"
      //   rows 6 clamps at the first ScreenRow, desiredColumn 9 kept
      // "alpha[ ]"
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("page-up", {
          mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 9 },
        }),
        { mdRow: 0, mdCol: 5, desiredColumn: 9 },
      );
    });

    it("moves Ctrl-F a single ScreenRow on a one-ScreenRow screen", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   rows 1 →
      // "alpha "
      // "[b]eta "
      // "gamma"
      assert.deepEqual(
        move("page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 1,
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("repeats the move with a count", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   2 Ctrl-F, rows 2 → two screens down
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 2,
          count: 2,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when jumping within the Viewport", () => {
    it("lands H on the viewport's first ScreenRow, at its first non-blank cell", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "[t]wo"
      //   top 2, rows 3 → the "gamma" ScreenRow at md (0,11)
      // "alpha "
      // "beta "
      // "[g]amma"
      // ""
      // "one "
      // "two"
      assert.deepEqual(
        move("viewport-top", {
          mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
          topScreenRow: 2,
          rows: 3,
        }),
        { mdRow: 0, mdCol: 11, desiredColumn: 0 },
      );
    });

    it("clamps H at the Document's last ScreenRow", () => {
      // "one "
      // "t[w]o"
      //   top 9 lands past the last ScreenRow, clamping to "two" at md (2,4)
      // "one "
      // "[t]wo"
      assert.deepEqual(
        move("viewport-top", {
          mdCursor: { mdRow: 2, mdCol: 5, desiredColumn: 0 },
          topScreenRow: 9,
          rows: 3,
        }),
        { mdRow: 2, mdCol: 4, desiredColumn: 0 },
      );
    });

    it("skips the landed ScreenRow's leading blanks", () => {
      // "[ ] deep"
      // "   "
      // ""
      //   top 0 → the "  deep" ScreenRow at md (0,2)
      // "  [d]eep"
      // "   "
      // ""
      assert.deepEqual(
        moveIndented("viewport-top", {
          mdRow: 0,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("falls back to the landed ScreenRow's first cell when the row is blank throughout", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   top 3 → the blank MdRow at md (1,0), desiredColumn reset to 0
      // "alpha "
      // "beta "
      // "gamma"
      // "[ ]"
      // "one "
      // "two"
      assert.deepEqual(
        move("viewport-top", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 7 },
          topScreenRow: 3,
          rows: 3,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("lands M on topScreenRow + floor(rows / 2)", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   top 2, rows 5 → row 4, the "one " ScreenRow at md (2,0)
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("viewport-middle", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 4 },
          topScreenRow: 2,
          rows: 5,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("lands M on the top ScreenRow when the viewport is one ScreenRow tall", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   top 0, rows 1 → screenRow 0 "alpha " at md (0,0), desiredColumn reset
      // "[a]lpha "
      // "beta "
      // "gamma"
      assert.deepEqual(
        move("viewport-middle", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 4 },
          rows: 1,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps M at the Document's last ScreenRow", () => {
      // "one "
      // "t[w]o"
      //   top 4, rows 4 → row 6 clamps to the "two" ScreenRow at md (2,4)
      // "one "
      // "[t]wo"
      assert.deepEqual(
        move("viewport-middle", {
          mdCursor: { mdRow: 2, mdCol: 5, desiredColumn: 0 },
          topScreenRow: 4,
          rows: 4,
        }),
        { mdRow: 2, mdCol: 4, desiredColumn: 0 },
      );
    });

    it("lands L on the viewport's last ScreenRow", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "[t]wo"
      //   top 0, rows 2 → row 1, the "beta " ScreenRow at md (0,6)
      // "alpha "
      // "[b]eta "
      // "gamma"
      // ""
      // "one "
      // "two"
      assert.deepEqual(
        move("viewport-bottom", {
          mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 0 },
          rows: 2,
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("clamps L at the Document's last ScreenRow", () => {
      // "one "
      // "t[w]o"
      //   top 3, rows 6 → row 8 clamps to the "two" ScreenRow at md (2,4)
      // "one "
      // "[t]wo"
      assert.deepEqual(
        move("viewport-bottom", {
          mdCursor: { mdRow: 2, mdCol: 5, desiredColumn: 0 },
          topScreenRow: 3,
          rows: 6,
        }),
        { mdRow: 2, mdCol: 4, desiredColumn: 0 },
      );
    });
  });

  describe("when scrolling the cursor's ScreenRow", () => {
    it("leaves the Cursor's cell and desired column unmoved for zt, zz and zb", () => {
      // "alpha "
      // "be[t]a "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   zt, zz and zb scroll only; cursor stays at md (0,8), desiredColumn 5 kept
      const mdCursor = { mdRow: 0, mdCol: 8, desiredColumn: 5 };
      assert.deepEqual(
        (["scroll-top", "scroll-middle", "scroll-bottom"] as const).map(
          (motion) => move(motion, { mdCursor }),
        ),
        [mdCursor, mdCursor, mdCursor],
      );
    });

    it("lands on the first non-blank of the cursor's ScreenRow for z<CR>, z. and z-", () => {
      // "alpha "
      // "be[t]a "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   landing on the "beta " ScreenRow moves to "b" at md (0,6), desiredColumn 0
      assert.deepEqual(
        (
          [
            "scroll-top-land",
            "scroll-middle-land",
            "scroll-bottom-land",
          ] as const
        ).map((motion) =>
          move(motion, {
            mdCursor: { mdRow: 0, mdCol: 8, desiredColumn: 5 },
          }),
        ),
        [
          { mdRow: 0, mdCol: 6, desiredColumn: 0 },
          { mdRow: 0, mdCol: 6, desiredColumn: 0 },
          { mdRow: 0, mdCol: 6, desiredColumn: 0 },
        ],
      );
    });

    it("skips the landed ScreenRow's leading blanks and resets the desired column", () => {
      // "  d[e]ep"
      // "   "
      // ""
      //   z<CR> lands on "d" at md (0,2), desiredColumn 2
      // "  [d]eep"
      // "   "
      // ""
      assert.deepEqual(
        moveIndented("scroll-top-land", {
          mdRow: 0,
          mdCol: 4,
          desiredColumn: 4,
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("lands on a continuation ScreenRow's first non-blank cell", () => {
      // "abcd"
      // "efgh"
      // " i[j]"
      //   z. lands on "i" at md (0,9), desiredColumn 1
      // "abcd"
      // "efgh"
      // " [i]j"
      assert.deepEqual(
        moveOn(LONG_TOKEN_LINES, {
          cols: 4,
          motion: "scroll-middle-land",
          mdCursor: { mdRow: 0, mdCol: 10, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 9, desiredColumn: 1 },
      );
    });

    it("falls back to the ScreenRow's first cell when it is blank throughout", () => {
      // "  deep"
      // "[ ]"
      // ""
      //   z- lands on col 0 of the blank ScreenRow at md (1,0), desiredColumn 0
      // "  deep"
      // "[ ]"
      // ""
      assert.deepEqual(
        moveIndented("scroll-bottom-land", {
          mdRow: 1,
          mdCol: 0,
          desiredColumn: 2,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when the Document is one empty MdRow", () => {
    it("keeps the MdCursor at col 0 on a vertical move", () => {
      // "[ ]" (single empty MdRow)
      //   down stays at md (0,0), desiredColumn 3 kept
      assert.deepEqual(
        moveOn([[]], {
          motion: "down",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 3 },
      );
    });

    it("keeps the MdCursor at col 0 on a word motion", () => {
      // "[ ]" (single empty MdRow)
      //   w stays at md (0,0), desiredColumn reset to 0
      assert.deepEqual(
        moveOn([[]], {
          motion: "word-forward",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 3 },
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when a motion has a count", () => {
    it("repeats a vertical motion, crossing ScreenRows and clamping at the Document end", () => {
      // "a[l]pha "
      // "beta "
      // "gamma"
      // ""
      // "one "
      // "two"
      //   3j →
      // "alpha "
      // "beta "
      // "gamma"
      // "[ ]"
      assert.deepEqual(
        move("down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 6,
          count: 3,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
      //   → 10j clamps on the last row
      // "one "
      // "[t]wo"
      assert.deepEqual(
        move("down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 6,
          count: 10,
        }),
        { mdRow: 2, mdCol: 4, desiredColumn: 0 },
      );
    });

    it("repeats a horizontal motion, setting desiredColumn to the landed screen column", () => {
      // "a[l]pha " → 3l
      // "alp[h]a "
      assert.deepEqual(
        move("right", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 6,
          count: 3,
        }),
        { mdRow: 0, mdCol: 3, desiredColumn: 3 },
      );
      // "gamm[a]" → 5l clamps on the last MdCell at screen column 4
      // "gamm[a]"
      assert.deepEqual(
        move("right", {
          mdCursor: { mdRow: 0, mdCol: 14, desiredColumn: 0 },
          rows: 6,
          count: 5,
        }),
        { mdRow: 0, mdCol: 15, desiredColumn: 4 },
      );
    });

    it("repeats a word motion", () => {
      // "alpha "
      // "beta "
      // "gamma"
      //   from "[a]lpha " → 2w
      // "alpha "
      // "beta "
      // "[g]amma" at screen column 0
      assert.deepEqual(
        move("word-forward", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 6,
          count: 2,
        }),
        { mdRow: 0, mdCol: 11, desiredColumn: 0 },
      );
    });

    it("repeats a half-page motion", () => {
      // 4 rows, half = 2; 2 Ctrl-D = 4 rows
      // "alpha "
      // "beta "
      // "gamma"
      // ""
      // "[o]ne "
      // "two"
      assert.deepEqual(
        move("half-page-down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 4,
          count: 2,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("keeps desiredColumn unclamped across repeated vertical steps", () => {
      // "alpha "
      // "beta "
      // "gamma"
      //   from "[a]lpha " desiredColumn 5 → 2j
      // "alpha "
      // "beta "
      // "gamm[a]" at screen column 4, desiredColumn still 5
      assert.deepEqual(
        move("down", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 5 },
          rows: 6,
          count: 2,
        }),
        { mdRow: 0, mdCol: 15, desiredColumn: 5 },
      );
    });

    it("ignores a count on an absolute motion", () => {
      // "alpha beta gam[m]a" → 5^
      // "[a]lpha beta gamma"
      assert.deepEqual(
        move("line-first-non-blank", {
          mdCursor: { mdRow: 0, mdCol: 14, desiredColumn: 4 },
          rows: 6,
          count: 5,
        }),
        { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when addressing an MdRow with line-address", () => {
    it("lands on the addressed MdRow's first non-blank MdCell", () => {
      // "alpha "
      // "beta "
      // "gamma"
      // "[ ]"
      // "one "
      // "two"
      //   from "[a]lpha " → 2gg addresses MdRow 1's blank row
      assert.deepEqual(
        move("line-address", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 6,
          count: 2,
        }),
        { mdRow: 1, mdCol: 0, desiredColumn: 0 },
      );
      //   → 3G addresses MdRow 2 at "one"
      assert.deepEqual(
        move("line-address", {
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
          rows: 6,
          count: 3,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("sets desiredColumn to the landed screen column", () => {
      // cols 10:
      // "  deep"
      // "[ ]"
      // ""
      //   → line-address 1 → screen column 2
      // "  d[e]ep"
      assert.deepEqual(
        moveIndented("line-address", { mdRow: 1, mdCol: 0, desiredColumn: 0 }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
      // cols 6:
      // "      "
      // "deep"
      // "      "
      // "x"
      //   from MdRow 1's blank row "[ ]" → line-address 1 at md col 6
      // "      "
      // "[d]eep" at screen column 0
      assert.deepEqual(
        moveOn(WRAPPED_INDENT_LINES, {
          cols: 6,
          motion: "line-address",
          mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
          count: 1,
        }),
        { mdRow: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("clamps an address past the last MdRow to it", () => {
      // "one "
      // "tw[o]"
      //   → 99gg clamps to MdRow 2, first non-blank "o"
      assert.deepEqual(
        move("line-address", {
          mdCursor: { mdRow: 2, mdCol: 6, desiredColumn: 2 },
          rows: 6,
          count: 99,
        }),
        { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      );
    });
  });

  describe("when the MdCursor it is given is reused", () => {
    it("leaves the given MdCursor untouched", () => {
      // "[a]lpha "
      // "beta "
      // "gamma"
      //   the input object still reads md (0,0), desiredColumn 5
      const mdCursor: MdCursor = { mdRow: 0, mdCol: 0, desiredColumn: 5 };

      move("down", { mdCursor: mdCursor });

      assert.deepEqual(mdCursor, { mdRow: 0, mdCol: 0, desiredColumn: 5 });
    });
  });
});

describe("#findMdCursor", () => {
  it("lands f on the next MdCell whose ch matches (§12.2)", () => {
    // "[a]b cd ef"
    //   → char c, desiredColumn 3
    // "ab [c]d ef"
    assert.deepEqual(
      findOn([lineOf("ab cd ef")], {
        motion: "find-forward",
        char: "c",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 3, desiredColumn: 3 },
    );
  });

  it("reaches a match on another ScreenRow of the same wrapped MdRow (§12.2)", () => {
    // "[a]lpha "
    // "beta "
    // "gamma"
    //   → char g, desiredColumn 0
    // "alpha "
    // "beta "
    // "[g]amma"
    assert.deepEqual(
      findOn(PAGE_LINES, {
        motion: "find-forward",
        char: "g",
        cols: 6,
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 11, desiredColumn: 0 },
    );
  });

  it("stays on the MdRow, never reaching a match in another one (§12.2)", () => {
    // "[a]lpha "
    // "beta "
    // "gamma"
    // " "
    // "one "
    // "two"
    //   → char o, which only the next MdRow holds
    assert.equal(
      findOn(PAGE_LINES, {
        motion: "find-forward",
        char: "o",
        cols: 6,
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      null,
    );
  });

  it("never wraps to its own MdRow's start (§12.2)", () => {
    // "alpha "
    // "beta "
    // "gam[m]a"
    //   → char l, which sits behind the MdCursor
    assert.equal(
      findOn(PAGE_LINES, {
        motion: "find-forward",
        char: "l",
        cols: 6,
        mdCursor: { mdRow: 0, mdCol: 14, desiredColumn: 2 },
      }),
      null,
    );
  });

  it("matches case-sensitively (§12.2)", () => {
    // "[A]b aB"
    //   → char a
    // "Ab [a]B"
    // "[A]b aB"
    //   → char A, which only sits behind the MdCursor
    assert.deepEqual(
      [
        findOn([lineOf("Ab aB")], {
          motion: "find-forward",
          char: "a",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        findOn([lineOf("Ab aB")], {
          motion: "find-forward",
          char: "A",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
      ],
      [{ mdRow: 0, mdCol: 3, desiredColumn: 3 }, null],
    );
  });

  it("targets a blank (§12.2)", () => {
    // "[a] [b](c)"
    //   → char blank, desiredColumn 1
    // "a[ ] [b](c)"
    assert.deepEqual(
      findOn([lineOf("a [b](c)")], {
        motion: "find-forward",
        char: " ",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 1, desiredColumn: 1 },
    );
  });

  it("targets a markup glyph (§12.2)", () => {
    // "[*]x*"
    //   → char *, desiredColumn 2
    // "*x[*]"
    assert.deepEqual(
      findOn([lineOf("*x*")], {
        motion: "find-forward",
        char: "*",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 2, desiredColumn: 2 },
    );
  });

  it("lands t on the MdCell just before the match (§12.2)", () => {
    // "[a]b cd ef"
    //   → char c, desiredColumn 2
    // "ab[ ]cd ef"
    assert.deepEqual(
      findOn([lineOf("ab cd ef")], {
        motion: "find-till-forward",
        char: "c",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 2, desiredColumn: 2 },
    );
  });

  it("lands t on the MdCursor's own MdCell when the match is the next one (§12.2)", () => {
    // "[a]b"
    //   → char b, desiredColumn 0
    // "[a]b"
    assert.deepEqual(
      findOn([lineOf("ab")], {
        motion: "find-till-forward",
        char: "b",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 0, desiredColumn: 0 },
    );
  });

  it("repeats the find count times (§12.2)", () => {
    // "[a] a a a"
    //   → count 2, char a, desiredColumn 4
    // "a a [a] a"
    assert.deepEqual(
      findOn([lineOf("a a a a")], {
        motion: "find-forward",
        char: "a",
        count: 2,
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 4, desiredColumn: 4 },
    );
  });

  it("lands on the last match reached when the count runs past it (§12.2)", () => {
    // "[a] a a a"
    //   → count 9, char a, desiredColumn 6
    // "a a a [a]"
    assert.deepEqual(
      findOn([lineOf("a a a a")], {
        motion: "find-forward",
        char: "a",
        count: 9,
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 6, desiredColumn: 6 },
    );
  });

  it("counts a till past a match that sits next to the MdCursor (§12.2)", () => {
    // "[x]xx"
    //   → char x, count 2, desiredColumn 1
    // "x[x]x"
    assert.deepEqual(
      findOn([lineOf("xxx")], {
        motion: "find-till-forward",
        char: "x",
        count: 2,
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 1, desiredColumn: 1 },
    );
  });

  it("repeats a till with its count, stopping just short of the last match (§12.2)", () => {
    // "[a] a a a"
    //   → count 9, char a, desiredColumn 5
    // "a a a[ ]a"
    assert.deepEqual(
      findOn([lineOf("a a a a")], {
        motion: "find-till-forward",
        char: "a",
        count: 9,
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 0, mdCol: 5, desiredColumn: 5 },
    );
  });

  it("lands F on the previous MdCell whose ch matches (§12.2)", () => {
    // "ab cd [e]f"
    //   → char c, desiredColumn 3
    // "ab [c]d ef"
    assert.deepEqual(
      findOn([lineOf("ab cd ef")], {
        motion: "find-backward",
        char: "c",
        mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 6 },
      }),
      { mdRow: 0, mdCol: 3, desiredColumn: 3 },
    );
  });

  it("reaches a match on another ScreenRow of the same wrapped MdRow backward (§12.2)", () => {
    // "alpha "
    // "beta "
    // "g[a]mma"
    //   → char e, desiredColumn 1
    // "alpha "
    // "b[e]ta "
    // "gamma"
    assert.deepEqual(
      findOn(PAGE_LINES, {
        motion: "find-backward",
        char: "e",
        cols: 6,
        mdCursor: { mdRow: 0, mdCol: 12, desiredColumn: 1 },
      }),
      { mdRow: 0, mdCol: 7, desiredColumn: 1 },
    );
  });

  it("stays on the MdRow when the match sits in another one earlier (§12.2)", () => {
    // "alpha "
    // "beta "
    // "gamma"
    // " "
    // "[o]ne "
    // "two"
    //   → char a, which only the earlier MdRow holds
    assert.equal(
      findOn(PAGE_LINES, {
        motion: "find-backward",
        char: "a",
        cols: 6,
        mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
      }),
      null,
    );
  });

  it("returns null when no matching MdCell sits before the MdCursor (§12.2)", () => {
    // "[a]b cd ef"
    //   → char f, which sits ahead of the MdCursor
    //   → char z, which the MdRow never holds
    // "[ ]"
    //   → char a, on an empty MdRow
    assert.deepEqual(
      [
        findOn([lineOf("ab cd ef")], {
          motion: "find-backward",
          char: "f",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        findOn([lineOf("ab cd ef")], {
          motion: "find-backward",
          char: "z",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        findOn([[]], {
          motion: "find-backward",
          char: "a",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
      ],
      [null, null, null],
    );
  });

  it("matches backward case-sensitively (§12.2)", () => {
    // "Ab [a]B"
    //   → char A lands at col 0; char a finds nothing before the MdCursor
    assert.deepEqual(
      [
        findOn([lineOf("Ab aB")], {
          motion: "find-backward",
          char: "A",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
        findOn([lineOf("Ab aB")], {
          motion: "find-backward",
          char: "a",
          mdCursor: { mdRow: 0, mdCol: 3, desiredColumn: 3 },
        }),
      ],
      [{ mdRow: 0, mdCol: 0, desiredColumn: 0 }, null],
    );
  });

  it("lands T on the MdCell just after the previous match (§12.2)", () => {
    // "ab cd [e]f"
    //   → char c, desiredColumn 4
    // "ab c[d] ef"
    assert.deepEqual(
      findOn([lineOf("ab cd ef")], {
        motion: "find-till-backward",
        char: "c",
        mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 6 },
      }),
      { mdRow: 0, mdCol: 4, desiredColumn: 4 },
    );
  });

  it("lands T on the MdCursor's own MdCell when the match sits just before it (§12.2)", () => {
    // "a[b]"
    //   → char a, desiredColumn 1
    // "a[b]"
    assert.deepEqual(
      findOn([lineOf("ab")], {
        motion: "find-till-backward",
        char: "a",
        mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      }),
      { mdRow: 0, mdCol: 1, desiredColumn: 1 },
    );
  });

  it("repeats a backward find count times (§12.2)", () => {
    // "a a [a] a"
    //   → count 2, char a, desiredColumn 2
    // "a [a] a a"
    assert.deepEqual(
      findOn([lineOf("a a a a")], {
        motion: "find-backward",
        char: "a",
        count: 2,
        mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 6 },
      }),
      { mdRow: 0, mdCol: 2, desiredColumn: 2 },
    );
  });

  it("lands on the last match reached when a backward count runs past it (§12.2)", () => {
    // "a a a [a]"
    //   → count 9, char a, desiredColumn 0
    // "[a] a a a"
    assert.deepEqual(
      findOn([lineOf("a a a a")], {
        motion: "find-backward",
        char: "a",
        count: 9,
        mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 6 },
      }),
      { mdRow: 0, mdCol: 0, desiredColumn: 0 },
    );
  });

  it("counts a backward till past a match next to the MdCursor (§12.2)", () => {
    // "xx[x]"
    //   → char x, count 2, desiredColumn 1
    // "x[x]x"
    assert.deepEqual(
      findOn([lineOf("xxx")], {
        motion: "find-till-backward",
        char: "x",
        count: 2,
        mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      }),
      { mdRow: 0, mdCol: 1, desiredColumn: 1 },
    );
  });

  it("repeats a backward till with its count, stopping just after the last match (§12.2)", () => {
    // "a a a [a]"
    //   → count 9, char a, desiredColumn 1
    // "a[ ]a a a"
    assert.deepEqual(
      findOn([lineOf("a a a a")], {
        motion: "find-till-backward",
        char: "a",
        count: 9,
        mdCursor: { mdRow: 0, mdCol: 6, desiredColumn: 6 },
      }),
      { mdRow: 0, mdCol: 1, desiredColumn: 1 },
    );
  });

  it("returns null when no MdCell of the MdRow matches (§12.2)", () => {
    // "[a]b cd ef"
    //   → char z, which the MdRow never holds
    // "[ ]"
    //   → char a, on an empty MdRow
    assert.deepEqual(
      [
        findOn([lineOf("ab cd ef")], {
          motion: "find-forward",
          char: "z",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        findOn([[]], {
          motion: "find-forward",
          char: "a",
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
      ],
      [null, null],
    );
  });
  describe("when it repeats a till find", () => {
    it("moves past the match it landed short of (§12.2)", () => {
      // "[a]aa"
      //   → a repeat's till a, which lands short of the second a
      // "a[a]a"
      assert.deepEqual(
        findOn([lineOf("aaa")], {
          motion: "find-till-forward",
          char: "a",
          repeat: true,
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
      // "aa[a]"
      //   → a repeat's till a backwards, which lands after the second a
      // "a[a]a"
      assert.deepEqual(
        findOn([lineOf("aaa")], {
          motion: "find-till-backward",
          char: "a",
          repeat: true,
          mdCursor: { mdRow: 0, mdCol: 2, desiredColumn: 2 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
    });

    it("repeats its single step for the count (§12.2)", () => {
      // "[a]aaa"
      //   → a repeat's till a, count 2
      // "aa[a]a"
      assert.deepEqual(
        findOn([lineOf("aaaa")], {
          motion: "find-till-forward",
          char: "a",
          count: 2,
          repeat: true,
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("lands on a match beside the Cursor when repeating a forward find (§12.2)", () => {
      // "[a]aa"
      //   → a repeat's forward a
      // "a[a]a"
      assert.deepEqual(
        findOn([lineOf("aaa")], {
          motion: "find-forward",
          char: "a",
          repeat: true,
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        { mdRow: 0, mdCol: 1, desiredColumn: 1 },
      );
    });

    it("misses when no match sits beyond the one it landed short of (§12.2)", () => {
      // "[a]b"
      //   → a repeat's till a, whose match sits beside the Cursor
      assert.equal(
        findOn([lineOf("ab")], {
          motion: "find-till-forward",
          char: "a",
          repeat: true,
          mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        }),
        null,
      );
    });
  });
});

describe("#findHighlightRanks", () => {
  it("ranks each ch by its occurrences outward from the Cursor in the search direction", () => {
    // "[a]baca"
    //   forward ranks: b 1, a 1, c 1, a 2
    assert.deepEqual(
      findHighlightRanks(lineOf("abaca"), {
        fromMdCol: 0,
        motion: "find-forward",
      }),
      [null, 1, 1, 1, 2],
    );
  });

  it("leaves the Cursor's own cell and the cells behind it unranked", () => {
    // "ab[a]ca"
    //   forward ranks only: c 1, a 1
    assert.deepEqual(
      findHighlightRanks(lineOf("abaca"), {
        fromMdCol: 2,
        motion: "find-forward",
      }),
      [null, null, null, 1, 1],
    );
  });

  it("counts blanks and markup glyphs as findable characters", () => {
    // "[a] b*c*d"
    //   forward ranks: blank 1, b 1, * 1, c 1, * 2, d 1
    assert.deepEqual(
      findHighlightRanks(lineOf("a b*c*d"), {
        fromMdCol: 0,
        motion: "find-forward",
      }),
      [null, 1, 1, 1, 1, 2, 1],
    );
  });

  it("caps every fourth and later occurrence at rank 4", () => {
    // "[a]aaaaa"
    //   forward ranks: 1, 2, 3, 4, 4, 4
    assert.deepEqual(
      findHighlightRanks(lineOf("aaaaaaa"), {
        fromMdCol: 0,
        motion: "find-forward",
      }),
      [null, 1, 2, 3, 4, 4, 4],
    );
  });

  it("ranks outward leftwards behind the Cursor for a backward find", () => {
    // "abaca[a]"
    //   backward ranks: a 1, c 1, a 2, b 1, a 3
    assert.deepEqual(
      findHighlightRanks(lineOf("abacaa"), {
        fromMdCol: 5,
        motion: "find-backward",
      }),
      [3, 1, 2, 1, 1, null],
    );
  });

  it("ranks a till find the same way as its find counterpart", () => {
    // "[a]baca"
    //   forward till ranks: b 1, a 1, c 1, a 2
    // "abac[a]"
    //   backward till ranks: c 1, a 1, b 1, a 2
    assert.deepEqual(
      [
        findHighlightRanks(lineOf("abaca"), {
          fromMdCol: 0,
          motion: "find-till-forward",
        }),
        findHighlightRanks(lineOf("abaca"), {
          fromMdCol: 4,
          motion: "find-till-backward",
        }),
      ],
      [
        [null, 1, 1, 1, 2],
        [2, 1, 1, 1, null],
      ],
    );
  });

  it("ranks nothing when the Cursor sits at the end in the search direction", () => {
    // "ab[a]"
    //   forward has no cells beyond the Cursor
    assert.deepEqual(
      findHighlightRanks(lineOf("aba"), {
        fromMdCol: 2,
        motion: "find-forward",
      }),
      [null, null, null],
    );
  });

  it("ranks nothing for an empty MdRow", () => {
    // "[ ]"
    assert.deepEqual(
      findHighlightRanks([], { fromMdCol: 0, motion: "find-forward" }),
      [],
    );
  });
});

describe("#scrollAnchorOf", () => {
  it("maps the six scroll motions to top, middle or bottom, and everything else to null", () => {
    const motions = [
      "scroll-top",
      "scroll-middle",
      "scroll-bottom",
      "scroll-top-land",
      "scroll-middle-land",
      "scroll-bottom-land",
      "down",
      "page-down",
    ] as const;

    assert.deepEqual(
      motions.map((motion) => scrollAnchorOf(motion)),
      ["top", "middle", "bottom", "top", "middle", "bottom", null, null],
    );
  });
});

describe("#reversedFindMotion", () => {
  it("flips the find's direction and keeps find-or-till (§12.2)", () => {
    assert.deepEqual(FIND_MOTIONS.map(reversedFindMotion), [
      "find-backward",
      "find-till-backward",
      "find-forward",
      "find-till-forward",
    ]);
  });
});

describe("#clampMdCursor", () => {
  it("returns a MdCursor inside the Document untouched", () => {
    assert.deepEqual(
      clampMdCursor(PAGE_LINES, {
        mdCursor: { mdRow: 0, mdCol: 4, desiredColumn: 7 },
      }),
      { mdRow: 0, mdCol: 4, desiredColumn: 7 },
    );
  });

  it("clamps a MdRow past the Document's last MdRow", () => {
    assert.deepEqual(
      clampMdCursor(PAGE_LINES, {
        mdCursor: { mdRow: 9, mdCol: 0, desiredColumn: 0 },
      }),
      { mdRow: 2, mdCol: 0, desiredColumn: 0 },
    );
  });

  it("clamps a MdCol past the MdRow's last MdCell, keeping the desired column", () => {
    assert.deepEqual(
      clampMdCursor(PAGE_LINES, {
        mdCursor: { mdRow: 0, mdCol: 99, desiredColumn: 8 },
      }),
      { mdRow: 0, mdCol: 15, desiredColumn: 8 },
    );
  });

  it("clamps a MdCol to 0 on an empty MdRow", () => {
    assert.deepEqual(
      clampMdCursor(PAGE_LINES, {
        mdCursor: { mdRow: 1, mdCol: 5, desiredColumn: 5 },
      }),
      { mdRow: 1, mdCol: 0, desiredColumn: 5 },
    );
  });

  it("returns the origin for an empty Document", () => {
    assert.deepEqual(
      clampMdCursor([], {
        mdCursor: { mdRow: 3, mdCol: 3, desiredColumn: 3 },
      }),
      MD_ORIGIN,
    );
  });
});

describe("#clampCursorToViewport", () => {
  it("leaves the MdCursor alone when its ScreenRow is visible", () => {
    // "alpha "
    // "b[e]ta "     ← visible
    // "gamma"
    //   viewport 1..3 keeps md (0,7) on screen (1,1)
    assert.deepEqual(
      clampCursorToViewport(PAGE_ROWS, {
        mdCursor: { mdRow: 0, mdCol: 7, desiredColumn: 1 },
        viewport: viewport(3, 1),
      }),
      { mdRow: 0, mdCol: 7, desiredColumn: 1 },
    );
  });

  it("moves the MdCursor to the top visible ScreenRow when it is above the Viewport", () => {
    // "[a]lpha "
    // "beta "
    // "[g]amma"     ← visible top
    //   viewport 2..4 lands md (0,0) on "g"
    assert.deepEqual(
      clampCursorToViewport(PAGE_ROWS, {
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
        viewport: viewport(3, 2),
      }),
      { mdRow: 0, mdCol: 11, desiredColumn: 0 },
    );
  });

  it("moves the MdCursor to the bottom visible ScreenRow when it is below the Viewport", () => {
    // "alpha "
    // "beta "
    // "gam[m]a"     ← visible bottom
    // " "           (blank MdRow)
    // "one "
    // "tw[o]"
    //   viewport 1..2 lands md (2,3) on "m" at desiredColumn 3
    assert.deepEqual(
      clampCursorToViewport(PAGE_ROWS, {
        mdCursor: { mdRow: 2, mdCol: 3, desiredColumn: 3 },
        viewport: viewport(2, 1),
      }),
      { mdRow: 0, mdCol: 14, desiredColumn: 3 },
    );
  });

  it("clamps the desired column to a short landed ScreenRow, keeping it unclamped", () => {
    // "alpha "
    // "beta[ ]"     ← visible bottom, desiredColumn 8 clamps to col 4
    // "[g]amma"
    //   viewport 0..1 lands md (0,11) on "beta " at col 4, desiredColumn 8 kept
    assert.deepEqual(
      clampCursorToViewport(PAGE_ROWS, {
        mdCursor: { mdRow: 0, mdCol: 11, desiredColumn: 8 },
        viewport: viewport(2, 0),
      }),
      { mdRow: 0, mdCol: 10, desiredColumn: 8 },
    );
  });
});

describe("#restoredScrollTop", () => {
  const MD_ROWS: MdRow[] = [
    lineOf("alpha"),
    lineOf("beta"),
    lineOf("gamma"),
    lineOf("delta"),
  ];

  function layoutOf(mdRows: MdRow[], rows: number): ScreenLayout {
    const screenRows = layoutScreenRows(mdRows, 4);
    const cellH = 20;

    return {
      mdRows,
      geometry: { cellW: 10, cellH, cols: 4, rows, gutterCols: 3 },
      screenRows,
      windowHeight: rows * cellH,
      contentHeight: screenRows.length * cellH,
    };
  }

  it("opens the Viewport at the stored top ScreenRow while the Cursor is in view (§12.1)", () => {
    // cols 4, rows 2:
    // "alph"
    // "a   "
    // "[x]eta"
    // "gamm"
    // "a   "
    // "delt"
    // "a   "
    //   the stored Viewport opens at "beta" and the Cursor sits in it, so it stays
    const layout = layoutOf(MD_ROWS, 2);

    assert.equal(
      restoredScrollTop({
        layout,
        mdCursor: { mdRow: 1, mdCol: 0, desiredColumn: 0 },
        top: { mdRow: 1, mdCol: 0 },
      }),
      40,
    );
  });

  it("pulls the Viewport down just enough to reveal a Cursor the stored top hides (§10.5, §12.1)", () => {
    // cols 4, rows 2:
    // "alph"   ← stored top
    // "a   "
    // "beta"
    // "gamm"
    // "a   "
    // "[x]elt"
    // "a   "
    //   the Cursor is below the stored Viewport, so the top lands on "gamm"'s continuation
    const layout = layoutOf(MD_ROWS, 2);

    assert.equal(
      restoredScrollTop({
        layout,
        mdCursor: { mdRow: 3, mdCol: 0, desiredColumn: 0 },
        top: { mdRow: 0, mdCol: 0 },
      }),
      80,
    );
  });

  it("lands a stored top past the last MdCell on the last ScreenRow (§12.1)", () => {
    // cols 4, rows 1:
    // "gamm"
    // "a   "
    // "delt"
    // "[a]   "  ← the last ScreenRow, where a stored top past the Document lands
    const layout = layoutOf(MD_ROWS, 1);

    assert.equal(
      restoredScrollTop({
        layout,
        mdCursor: { mdRow: 3, mdCol: 4, desiredColumn: 0 },
        top: { mdRow: 3, mdCol: 99 },
      }),
      120,
    );
  });

  it("clamps a stored top ScreenRow past the Document's last screen (§12.1)", () => {
    // cols 4, rows 2:
    // "alph"
    // "a   "
    // "beta"
    // "gamm"
    // "a   "
    // "[x]elt"  ← the stored top is past the Document, so the Viewport stops at ScreenRow 5
    // "a   "
    const layout = layoutOf(MD_ROWS, 2);

    assert.equal(
      restoredScrollTop({
        layout,
        mdCursor: { mdRow: 3, mdCol: 0, desiredColumn: 0 },
        top: { mdRow: 99, mdCol: 0 },
      }),
      100,
    );
  });
});
