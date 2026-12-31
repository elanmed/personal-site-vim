import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createScreenLayoutStore,
  emptyScreenLayout,
  fitScreenGeometry,
  gutterBandCols,
  gutterText,
  gutterWidth,
  layoutScreenRows,
  measureGrid,
  recomputeScreenLayout,
  progressBarFraction,
  rowWindowForLayout,
  restoredTopScreenRow,
  revealViewport,
  scrollTopForAnchor,
  snapScroll,
  snapScrollOffset,
  visibleScreenRowRange,
  watchDevicePixelRatio,
  wrap,
  type CellSize,
  type ContainerBox,
  type LayoutEffects,
  type ScreenLayout,
  type ScreenRow,
} from "#src/client/geometry.ts";
import { fakeScrollBox, lineOf } from "#src/server/test-helpers.ts";
import type { MdRow, ScreenCell } from "#src/shared/types.ts";

function fakeMeasureElements() {
  return {
    container: { clientHeight: 100 },
    scroll: { clientWidth: 800 },
    probe: { getBoundingClientRect: () => ({ width: 90, height: 12 }) },
  };
}

describe("#measureGrid", () => {
  it("yields nothing when the container, the scroll box or the probe is missing", () => {
    const { container, scroll, probe } = fakeMeasureElements();

    assert.deepEqual(
      [
        measureGrid({ container: null, scroll, probe }),
        measureGrid({ container, scroll: null, probe }),
        measureGrid({ container, scroll, probe: null }),
      ],
      [null, null, null],
    );
  });

  it("measures the cell size from the probe and the box from the scroll and the container", () => {
    assert.deepEqual(measureGrid(fakeMeasureElements()), {
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 800, height: 84 },
    });
  });
});

describe("#fitScreenGeometry", () => {
  it("derives cols and rows from the container box, keeping one cellH for the status Row (§10.1)", () => {
    assert.deepEqual(
      fitScreenGeometry(
        { cellW: 10, cellH: 20 },
        { box: { width: 800, height: 420 }, mdRowCount: 3 },
      ),
      { cellW: 10, cellH: 20, cols: 76, rows: 20, gutterCols: 4 },
    );
  });

  it("sizes the Gutter three cells wider than the MdRow count's digits and takes it out of cols (§10.1, §10.6)", () => {
    assert.deepEqual(
      fitScreenGeometry(
        { cellW: 10, cellH: 20 },
        { box: { width: 800, height: 420 }, mdRowCount: 100 },
      ),
      { cellW: 10, cellH: 20, cols: 74, rows: 20, gutterCols: 6 },
    );
  });

  it("floors a partial column and a partial Row (§10.1)", () => {
    assert.deepEqual(
      fitScreenGeometry(
        { cellW: 9, cellH: 18 },
        { box: { width: 120, height: 64 }, mdRowCount: 9 },
      ),
      { cellW: 9, cellH: 18, cols: 9, rows: 2, gutterCols: 4 },
    );
  });

  it("clamps cols to one when the box is narrower than the Gutter plus one cell (§10.1)", () => {
    assert.deepEqual(
      fitScreenGeometry(
        { cellW: 10, cellH: 20 },
        { box: { width: 5, height: 25 }, mdRowCount: 1 },
      ),
      { cellW: 10, cellH: 20, cols: 1, rows: 0, gutterCols: 4 },
    );
  });
});

describe("#restoredTopScreenRow", () => {
  it("keeps the stored top ScreenRow while the Cursor's ScreenRow is in view (§12.1)", () => {
    assert.equal(
      restoredTopScreenRow({
        topScreenRow: 10,
        cursorScreenRow: 12,
        rows: 5,
        screenRowCount: 40,
      }),
      10,
    );
  });

  it("pulls the top down to reveal a Cursor below the stored Viewport (§10.5, §12.1)", () => {
    assert.equal(
      restoredTopScreenRow({
        topScreenRow: 10,
        cursorScreenRow: 20,
        rows: 5,
        screenRowCount: 40,
      }),
      16,
    );
  });

  it("pulls the top up to reveal a Cursor above the stored Viewport (§10.5, §12.1)", () => {
    assert.equal(
      restoredTopScreenRow({
        topScreenRow: 10,
        cursorScreenRow: 4,
        rows: 5,
        screenRowCount: 40,
      }),
      4,
    );
  });

  it("clamps a stored top ScreenRow past the last screen and still reveals the Cursor (§12.1)", () => {
    assert.equal(
      restoredTopScreenRow({
        topScreenRow: 30,
        cursorScreenRow: 33,
        rows: 5,
        screenRowCount: 35,
      }),
      30,
    );
  });
});

describe("#revealViewport", () => {
  it("leaves the Viewport alone when the ScreenRow is already visible", () => {
    assert.deepEqual(
      revealViewport({ topScreenRow: 4, rows: 5 }, { cursorScreenRow: 6 }),
      { topScreenRow: 4, rows: 5 },
    );
  });

  it("scrolls up just enough when the ScreenRow is above the Viewport", () => {
    assert.deepEqual(
      revealViewport({ topScreenRow: 4, rows: 5 }, { cursorScreenRow: 2 }),
      { topScreenRow: 2, rows: 5 },
    );
  });

  it("scrolls down just enough when the ScreenRow is below the Viewport", () => {
    assert.deepEqual(
      revealViewport({ topScreenRow: 4, rows: 5 }, { cursorScreenRow: 9 }),
      { topScreenRow: 5, rows: 5 },
    );
  });

  it("treats a zero-height Viewport as one Row", () => {
    assert.deepEqual(
      revealViewport({ topScreenRow: 0, rows: 0 }, { cursorScreenRow: 3 }),
      { topScreenRow: 3, rows: 0 },
    );
  });
});

describe("#snapScrollOffset", () => {
  it("rounds the offset to the nearest ScreenRow and reports that Row's offset", () => {
    assert.deepEqual(snapScrollOffset(52, { cellH: 20 }), {
      topScreenRow: 3,
      scrollTop: 60,
    });
  });

  it("keeps an offset already on a ScreenRow boundary", () => {
    assert.deepEqual(snapScrollOffset(40, { cellH: 20 }), {
      topScreenRow: 2,
      scrollTop: 40,
    });
  });

  it("rounds an offset below half a Row back to the Row above", () => {
    assert.deepEqual(snapScrollOffset(29, { cellH: 20 }), {
      topScreenRow: 1,
      scrollTop: 20,
    });
  });

  it("snaps a fractional Row height to its exact pixel offset", () => {
    assert.deepEqual(snapScrollOffset(50, { cellH: 31.5 }), {
      topScreenRow: 2,
      scrollTop: 63,
    });
  });

  it("snaps to the top with no offset while the cell height is zero", () => {
    assert.deepEqual(snapScrollOffset(52, { cellH: 0 }), {
      topScreenRow: 0,
      scrollTop: 0,
    });
  });
});

describe("#visibleScreenRowRange", () => {
  it("yields an empty range for an empty document", () => {
    assert.deepEqual(
      visibleScreenRowRange({
        screenRowCount: 0,
        cellH: 20,
        scrollTop: 0,
        viewportHeight: 120,
        overscan: 4,
      }),
      { start: 0, end: 0 },
    );
  });

  it("yields no rows while the cell height is zero", () => {
    assert.deepEqual(
      visibleScreenRowRange({
        screenRowCount: 100,
        cellH: 0,
        scrollTop: 0,
        viewportHeight: 120,
        overscan: 4,
      }),
      { start: 0, end: 0 },
    );
  });

  it("windows the visible ScreenRows plus overscan around a scroll position inside the document", () => {
    assert.deepEqual(
      visibleScreenRowRange({
        screenRowCount: 200,
        cellH: 20,
        scrollTop: 1000,
        viewportHeight: 120,
        overscan: 4,
      }),
      { start: 46, end: 60 },
    );
  });

  it("clamps overscan past the start of the document", () => {
    assert.deepEqual(
      visibleScreenRowRange({
        screenRowCount: 20,
        cellH: 20,
        scrollTop: 0,
        viewportHeight: 120,
        overscan: 4,
      }),
      { start: 0, end: 10 },
    );
  });

  it("clamps overscan past the end of the document", () => {
    assert.deepEqual(
      visibleScreenRowRange({
        screenRowCount: 20,
        cellH: 20,
        scrollTop: 280,
        viewportHeight: 120,
        overscan: 4,
      }),
      { start: 10, end: 20 },
    );
  });

  it("re-derives the window from a fixed scroll position when the cell height changes", () => {
    assert.deepEqual(
      visibleScreenRowRange({
        screenRowCount: 100,
        cellH: 10,
        scrollTop: 100,
        viewportHeight: 100,
        overscan: 4,
      }),
      { start: 6, end: 24 },
    );
  });
});

describe("#emptyScreenLayout", () => {
  it("gives an empty layout for the Document's MdRows", () => {
    const mdRows: MdRow[] = [lineOf("ab")];

    assert.deepEqual(emptyScreenLayout(mdRows), {
      mdRows,
      geometry: { cellW: 0, cellH: 0, cols: 0, rows: 0, gutterCols: 0 },
      screenRows: [],
      windowHeight: 0,
      contentHeight: 0,
    });
  });
});

describe("#rowWindowForLayout", () => {
  it("yields no rows for the empty layout", () => {
    assert.deepEqual(
      rowWindowForLayout({
        layout: emptyScreenLayout([lineOf("ab")]),
        scrollTop: 0,
        overscan: 4,
      }),
      { start: 0, end: 0 },
    );
  });

  it("windows the laid-out ScreenRows from the Viewport height and the scroll position", () => {
    // cols 4, rows 2, cellH 20, scrolled to ScreenRow 2 with an overscan of 1:
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    // "abcd"
    //   the ten ScreenRows
    const mdRows: MdRow[] = Array.from({ length: 10 }, () => lineOf("abcd"));
    const screenRows = layoutScreenRows(mdRows, 4);

    assert.deepEqual(
      rowWindowForLayout({
        layout: {
          mdRows,
          geometry: { cellW: 10, cellH: 20, cols: 4, rows: 2, gutterCols: 3 },
          screenRows,
          windowHeight: 40,
          contentHeight: 200,
        },
        scrollTop: 40,
        overscan: 1,
      }),
      { start: 1, end: 5 },
    );
  });
});

describe("#snapScroll", () => {
  it("jumps the scroll box to the offset when motion is reduced", () => {
    const scroll = fakeScrollBox(40);

    snapScroll(scroll, { offset: 240, reducedMotion: true });

    assert.deepEqual(
      { scrollTop: scroll.scrollTop, smoothScrolls: scroll.smoothScrolls },
      { scrollTop: 240, smoothScrolls: [] },
    );
  });

  it("scrolls the scroll box smoothly to the offset otherwise", () => {
    const scroll = fakeScrollBox(40);

    snapScroll(scroll, { offset: 240, reducedMotion: false });

    assert.deepEqual(
      { scrollTop: scroll.scrollTop, smoothScrolls: scroll.smoothScrolls },
      { scrollTop: 240, smoothScrolls: [{ top: 240, behavior: "smooth" }] },
    );
  });
});

describe("#progressBarFraction", () => {
  it("is 0 at the top and 1 at the last scrollable ScreenRow (§11.5)", () => {
    assert.deepEqual(
      [
        progressBarFraction(0, { rows: 10, screenRowCount: 18 }),
        progressBarFraction(8, { rows: 10, screenRowCount: 18 }),
      ],
      [0, 1],
    );
  });

  it("scales with topRow across the scrollable ScreenRows (§11.5)", () => {
    assert.equal(
      progressBarFraction(3, { rows: 10, screenRowCount: 18 }),
      0.375,
    );
  });

  it("clamps topRow outside the scrollable ScreenRows (§11.5)", () => {
    assert.deepEqual(
      [
        progressBarFraction(-2, { rows: 10, screenRowCount: 18 }),
        progressBarFraction(12, { rows: 10, screenRowCount: 18 }),
      ],
      [0, 1],
    );
  });

  it("answers no fraction when the ScreenRows fit the Viewport, the empty layout included (§11.5)", () => {
    assert.deepEqual(
      [
        progressBarFraction(0, { rows: 10, screenRowCount: 10 }),
        progressBarFraction(3, { rows: 10, screenRowCount: 4 }),
        progressBarFraction(0, { rows: 0, screenRowCount: 0 }),
      ],
      [null, null, null],
    );
  });
});

describe("#scrollTopForAnchor", () => {
  it("puts the cursor's ScreenRow at the top, middle or bottom of the Viewport", () => {
    assert.deepEqual(
      (["top", "middle", "bottom"] as const).map((anchor) =>
        scrollTopForAnchor({
          anchor,
          cursorScreenRow: 10,
          rows: 5,
          screenRowCount: 20,
        }),
      ),
      [10, 8, 6],
    );
  });

  it("clamps the scroll to the Document's first and last scrollable ScreenRow", () => {
    assert.deepEqual(
      (["top", "middle", "bottom"] as const).map((anchor) =>
        scrollTopForAnchor({
          anchor,
          cursorScreenRow: 1,
          rows: 5,
          screenRowCount: 20,
        }),
      ),
      [1, 0, 0],
    );
    assert.deepEqual(
      (["top", "middle", "bottom"] as const).map((anchor) =>
        scrollTopForAnchor({
          anchor,
          cursorScreenRow: 18,
          rows: 5,
          screenRowCount: 20,
        }),
      ),
      [15, 15, 14],
    );
  });

  it("clamps to the Document's top when it is shorter than the Viewport", () => {
    assert.deepEqual(
      (["top", "middle", "bottom"] as const).map((anchor) =>
        scrollTopForAnchor({
          anchor,
          cursorScreenRow: 2,
          rows: 5,
          screenRowCount: 3,
        }),
      ),
      [0, 0, 0],
    );
  });

  it("treats a zero-height Viewport as one Row", () => {
    assert.deepEqual(
      (["top", "middle", "bottom"] as const).map((anchor) =>
        scrollTopForAnchor({
          anchor,
          cursorScreenRow: 3,
          rows: 0,
          screenRowCount: 10,
        }),
      ),
      [3, 3, 3],
    );
  });
});

describe("#gutterBandCols", () => {
  it("takes the gap cell off the Gutter, leaving the grey band's cells (§10.6)", () => {
    assert.equal(gutterBandCols(5), 4);
  });
});

describe("#gutterWidth", () => {
  it("gives the Gutter's width in pixels from its columns and the cell width (§10.1)", () => {
    assert.equal(gutterWidth(10, 3), 30);
  });
});

describe("#gutterText", () => {
  it("right-aligns an MdRow's 1-based number between a padding cell and the separator cell (§10.6)", () => {
    //   a 4-cell Gutter (a 3-cell band beside one padding cell), then 4 cols, MdRow 5
    // "cd  "
    assert.equal(
      gutterText(
        { fromMdRow: 4, fromMdCol: 0, cells: cellsOf("cd", 4), usedCols: 2 },
        { previous: undefined, gutterCols: 4 },
      ),
      " 5 ",
    );
  });

  it("fills the digit width for a two-digit MdRow index (§10.6)", () => {
    //   a 5-cell Gutter (a 4-cell band beside one padding cell), then 4 cols, MdRow 10
    // "cd  "
    assert.equal(
      gutterText(
        { fromMdRow: 9, fromMdCol: 0, cells: cellsOf("cd", 4), usedCols: 2 },
        { previous: undefined, gutterCols: 5 },
      ),
      " 10 ",
    );
  });

  it("leaves a continuation ScreenRow blank (§10.6)", () => {
    //   a 5-cell Gutter (a 4-cell band beside one padding cell), then 4 cols, MdRow 2
    // "ab  "
    // "cd  "
    assert.equal(
      gutterText(
        { fromMdRow: 1, fromMdCol: 2, cells: cellsOf("cd", 4), usedCols: 2 },
        {
          previous: {
            fromMdRow: 1,
            fromMdCol: 0,
            cells: cellsOf("ab", 4),
            usedCols: 2,
          },
          gutterCols: 5,
        },
      ),
      "    ",
    );
  });

  it("still numbers a blank MdRow (§10.6)", () => {
    //   a 4-cell Gutter (a 3-cell band beside one padding cell), then 4 cols, MdRow 3
    // "[ ]   "
    assert.equal(
      gutterText(
        { fromMdRow: 2, fromMdCol: 0, cells: cellsOf("", 4), usedCols: 0 },
        {
          previous: {
            fromMdRow: 1,
            fromMdCol: 0,
            cells: cellsOf("x", 4),
            usedCols: 1,
          },
          gutterCols: 4,
        },
      ),
      " 3 ",
    );
  });

  it("numbers every MdRow of a wrapped layout on its first ScreenRow (§10.6)", () => {
    //   a 4-cell Gutter (a 3-cell band beside one padding cell), then 4 cols
    // "ab  "
    // "cd  "
    // "ef  "
    const screenRows = layoutScreenRows([lineOf("ab cd"), lineOf("ef")], 4);

    assert.deepEqual(
      screenRows.map((screenRow, index) =>
        gutterText(screenRow, {
          previous: screenRows[index - 1],
          gutterCols: 4,
        }),
      ),
      [" 1 ", "   ", " 2 "],
    );
  });
});
function cellsOf(text: string, cols: number): ScreenCell[] {
  return Array.from(text.padEnd(cols, " "), (ch) => ({
    ch,
    group: "text" as const,
  }));
}

describe("#wrap", () => {
  it("wraps an empty MdRow into one blank ScreenRow", () => {
    assert.deepEqual(wrap([], { cols: 4, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("", 4), usedCols: 0 },
    ]);
  });

  it("keeps an MdRow that fits on one ScreenRow, tail-padded to cols", () => {
    assert.deepEqual(wrap(lineOf("ab cd"), { cols: 10, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("ab cd", 10), usedCols: 5 },
    ]);
  });

  it("breaks at the last whitespace within cols, keeping the space as the ScreenRow's last ScreenCell", () => {
    assert.deepEqual(wrap(lineOf("hello world"), { cols: 8, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("hello ", 8), usedCols: 6 },
      { fromMdRow: 0, fromMdCol: 6, cells: cellsOf("world", 8), usedCols: 5 },
    ]);
  });

  it("breaks at the last whitespace of every chunk, resetting the search per ScreenRow", () => {
    assert.deepEqual(
      wrap(lineOf("hello world abcdefghijkl"), { cols: 8, fromMdRow: 0 }),
      [
        {
          fromMdRow: 0,
          fromMdCol: 0,
          cells: cellsOf("hello ", 8),
          usedCols: 6,
        },
        {
          fromMdRow: 0,
          fromMdCol: 6,
          cells: cellsOf("world ", 8),
          usedCols: 6,
        },
        {
          fromMdRow: 0,
          fromMdCol: 12,
          cells: cellsOf("abcdefgh", 8),
          usedCols: 8,
        },
        {
          fromMdRow: 0,
          fromMdCol: 20,
          cells: cellsOf("ijkl", 8),
          usedCols: 4,
        },
      ],
    );
  });

  it("breaks a token longer than cols at the edge", () => {
    assert.deepEqual(wrap(lineOf("abcdefghij"), { cols: 4, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("abcd", 4), usedCols: 4 },
      { fromMdRow: 0, fromMdCol: 4, cells: cellsOf("efgh", 4), usedCols: 4 },
      { fromMdRow: 0, fromMdCol: 8, cells: cellsOf("ij", 4), usedCols: 2 },
    ]);
  });

  it("keeps runs of spaces intact when the last whitespace in the chunk is chosen", () => {
    assert.deepEqual(wrap(lineOf("ab   cd"), { cols: 4, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("ab  ", 4), usedCols: 4 },
      { fromMdRow: 0, fromMdCol: 4, cells: cellsOf(" cd", 4), usedCols: 3 },
    ]);
  });

  it("breaks past the last space in the chunk", () => {
    assert.deepEqual(wrap(lineOf("ab cdefgh"), { cols: 8, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("ab ", 8), usedCols: 3 },
      { fromMdRow: 0, fromMdCol: 3, cells: cellsOf("cdefgh", 8), usedCols: 6 },
    ]);
  });

  it("breaks at the chunk's width when the chunk holds no space", () => {
    assert.deepEqual(wrap(lineOf("hello,worldly"), { cols: 6, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("hello,", 6), usedCols: 6 },
      { fromMdRow: 0, fromMdCol: 6, cells: cellsOf("worldl", 6), usedCols: 6 },
      { fromMdRow: 0, fromMdCol: 12, cells: cellsOf("y", 6), usedCols: 1 },
    ]);
  });

  it("breaks at the chunk's width when the chunk ends in a space", () => {
    assert.deepEqual(wrap(lineOf("abc def"), { cols: 4, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("abc ", 4), usedCols: 4 },
      { fromMdRow: 0, fromMdCol: 4, cells: cellsOf("def", 4), usedCols: 3 },
    ]);
  });

  it("keeps a trailing space in the final ScreenRow's length", () => {
    assert.deepEqual(wrap(lineOf("abc "), { cols: 3, fromMdRow: 0 }), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("abc", 3), usedCols: 3 },
      { fromMdRow: 0, fromMdCol: 3, cells: cellsOf(" ", 3), usedCols: 1 },
    ]);
  });

  it("carries each MdCell's group and link through to the ScreenRow's ScreenCells", () => {
    const linked: ScreenCell = {
      ch: "a",
      group: "markup.strong",
      link: "/about",
    };

    assert.deepEqual(wrap([linked], { cols: 4, fromMdRow: 0 }), [
      {
        fromMdRow: 0,
        fromMdCol: 0,
        cells: [linked, ...cellsOf("", 3)],
        usedCols: 1,
      },
    ]);
  });
});

describe("#layoutScreenRows", () => {
  it("flattens every MdRow's ScreenRows into screen order, each carrying its fromMdRow", () => {
    assert.deepEqual(
      layoutScreenRows([lineOf("ab cd"), lineOf("x"), lineOf("ef")], 4),
      [
        { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("ab ", 4), usedCols: 3 },
        { fromMdRow: 0, fromMdCol: 3, cells: cellsOf("cd", 4), usedCols: 2 },
        { fromMdRow: 1, fromMdCol: 0, cells: cellsOf("x", 4), usedCols: 1 },
        { fromMdRow: 2, fromMdCol: 0, cells: cellsOf("ef", 4), usedCols: 2 },
      ],
    );
  });

  it("gives an empty MdRow its own blank ScreenRow at its fromMdRow", () => {
    assert.deepEqual(layoutScreenRows([lineOf("a"), [], lineOf("b")], 2), [
      { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("a", 2), usedCols: 1 },
      { fromMdRow: 1, fromMdCol: 0, cells: cellsOf("", 2), usedCols: 0 },
      { fromMdRow: 2, fromMdCol: 0, cells: cellsOf("b", 2), usedCols: 1 },
    ]);
  });

  it("gives no ScreenRows for an empty page", () => {
    assert.deepEqual(layoutScreenRows([], 4), []);
  });
});

const MD_ROWS: MdRow[] = [lineOf("ab cd")];
// cols 4:
// "ab "
// "cd"
const WRAPPED_ROWS: ScreenRow[] = [
  { fromMdRow: 0, fromMdCol: 0, cells: cellsOf("ab ", 4), usedCols: 3 },
  { fromMdRow: 0, fromMdCol: 3, cells: cellsOf("cd", 4), usedCols: 2 },
];
const PREVIOUS_LAYOUT: ScreenLayout = {
  mdRows: MD_ROWS,
  geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4, gutterCols: 4 },
  screenRows: WRAPPED_ROWS,
  windowHeight: 80,
  contentHeight: 40,
};

describe("#recomputeScreenLayout", () => {
  it("wraps every MdRow and reveals the Cursor against the empty layout on the first layout (§10.1, §10.3, §10.5)", () => {
    // cols 8:
    // "ab cd   "
    assert.deepEqual(
      recomputeScreenLayout(MD_ROWS, {
        previous: emptyScreenLayout(MD_ROWS),
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 120, height: 100 },
      }),
      {
        layout: {
          mdRows: MD_ROWS,
          geometry: { cellW: 10, cellH: 20, cols: 8, rows: 4, gutterCols: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("ab cd", 8),
              usedCols: 5,
            },
          ],
          windowHeight: 80,
          contentHeight: 20,
        },
        cursorNeedsScroll: true,
      },
    );
  });

  it("sets the scrollable height to the ScreenRow count times the cell height (§10.3)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const mdRows = [lineOf("ab cd")];
    const result = recomputeScreenLayout(mdRows, {
      previous: emptyScreenLayout(mdRows),
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 80, height: 100 },
    });

    assert.equal(result.layout.contentHeight, 40);
  });

  it("wraps at the floored one column against the empty layout when the box is too narrow for one cell (§10.3, §10.5)", () => {
    const mdRows = [lineOf("ab")];

    assert.deepEqual(
      recomputeScreenLayout(mdRows, {
        previous: emptyScreenLayout(mdRows),
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 5, height: 25 },
      }),
      {
        layout: {
          mdRows,
          geometry: { cellW: 10, cellH: 20, cols: 1, rows: 0, gutterCols: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("a", 1),
              usedCols: 1,
            },
            {
              fromMdRow: 0,
              fromMdCol: 1,
              cells: cellsOf("b", 1),
              usedCols: 1,
            },
          ],
          windowHeight: 0,
          contentHeight: 40,
        },
        cursorNeedsScroll: true,
      },
    );
  });

  it("re-wraps every MdRow, the screen rows and the pixel heights and reveals the Cursor when cols changes (§10.3, §10.5)", () => {
    // cols 8:
    // "ab cd   "
    assert.deepEqual(
      recomputeScreenLayout(MD_ROWS, {
        previous: PREVIOUS_LAYOUT,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 120, height: 100 },
      }),
      {
        layout: {
          mdRows: MD_ROWS,
          geometry: { cellW: 10, cellH: 20, cols: 8, rows: 4, gutterCols: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("ab cd", 8),
              usedCols: 5,
            },
          ],
          windowHeight: 80,
          contentHeight: 20,
        },
        cursorNeedsScroll: true,
      },
    );
  });

  it("re-wraps and reveals the Cursor when the MdRows change at the same cols (§10.3, §10.5)", () => {
    // cols 4:
    // "xy z"
    assert.deepEqual(
      recomputeScreenLayout([lineOf("xy z")], {
        previous: PREVIOUS_LAYOUT,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 80, height: 100 },
      }),
      {
        layout: {
          mdRows: [lineOf("xy z")],
          geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4, gutterCols: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("xy z", 4),
              usedCols: 4,
            },
          ],
          windowHeight: 80,
          contentHeight: 20,
        },
        cursorNeedsScroll: true,
      },
    );
  });

  it("re-wraps and reveals the Cursor when cols and rows change together (§10.3, §10.5)", () => {
    // cols 8:
    // "ab cd   "
    assert.deepEqual(
      recomputeScreenLayout(MD_ROWS, {
        previous: PREVIOUS_LAYOUT,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 120, height: 200 },
      }),
      {
        layout: {
          mdRows: MD_ROWS,
          geometry: { cellW: 10, cellH: 20, cols: 8, rows: 9, gutterCols: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("ab cd", 8),
              usedCols: 5,
            },
          ],
          windowHeight: 180,
          contentHeight: 20,
        },
        cursorNeedsScroll: true,
      },
    );
  });

  it("resizes the window and re-applies visibility without re-wrapping when only rows changes (§10.3)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 80, height: 200 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 10, cellH: 20, cols: 4, rows: 9, gutterCols: 4 },
        screenRows: WRAPPED_ROWS,
        windowHeight: 180,
        contentHeight: 40,
      },
      cursorNeedsScroll: true,
    });
  });

  it("updates the cell size and pixel heights without re-wrapping and reveals the Cursor when only the cell size changes and cols is unchanged (§10.3, §10.5)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 9.5, cellH: 10 },
      box: { width: 80, height: 100 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 9.5, cellH: 10, cols: 4, rows: 9, gutterCols: 4 },
        screenRows: WRAPPED_ROWS,
        windowHeight: 90,
        contentHeight: 20,
      },
      cursorNeedsScroll: true,
    });
  });

  it("updates the cell size without resizing the window or re-wrapping and reveals the Cursor when cell size changes but cols and rows stay (§10.3, §10.5)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 9.5, cellH: 20 },
      box: { width: 80, height: 100 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 9.5, cellH: 20, cols: 4, rows: 4, gutterCols: 4 },
        screenRows: WRAPPED_ROWS,
        windowHeight: 80,
        contentHeight: 40,
      },
      cursorNeedsScroll: true,
    });
  });

  it("re-wraps when the MdRow count's digits widen the Gutter, taking the extra column out of cols (§10.3, §10.6)", () => {
    //   nine MdRows of "abcd" at cols 4 beside a 2-cell Gutter
    // "abcd"
    //   ten MdRows of "abcd" at cols 3 beside a 3-cell Gutter
    // "abc"
    // "d  "
    const nineRows: MdRow[] = Array.from({ length: 9 }, () => lineOf("abcd"));
    const tenRows: MdRow[] = Array.from({ length: 10 }, () => lineOf("abcd"));
    const before = recomputeScreenLayout(nineRows, {
      previous: emptyScreenLayout(nineRows),
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 80, height: 100 },
    }).layout;

    assert.deepEqual(
      { geometry: before.geometry, rowCount: before.screenRows.length },
      {
        geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4, gutterCols: 4 },
        rowCount: 9,
      },
    );

    const after = recomputeScreenLayout(tenRows, {
      previous: before,
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 80, height: 100 },
    });

    assert.deepEqual(
      {
        geometry: after.layout.geometry,
        firstRows: after.layout.screenRows
          .slice(0, 2)
          .map((screenRow) => [screenRow.fromMdCol, screenRow.usedCols]),
        rowCount: after.layout.screenRows.length,
        contentHeight: after.layout.contentHeight,
        cursorNeedsScroll: after.cursorNeedsScroll,
      },
      {
        geometry: { cellW: 10, cellH: 20, cols: 3, rows: 4, gutterCols: 5 },
        firstRows: [
          [0, 3],
          [3, 1],
        ],
        rowCount: 20,
        contentHeight: 400,
        cursorNeedsScroll: true,
      },
    );
  });

  it("leaves the wrap, window and visibility alone when the geometry is unchanged (§10.3)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 80, height: 100 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4, gutterCols: 4 },
        screenRows: WRAPPED_ROWS,
        windowHeight: 80,
        contentHeight: 40,
      },
      cursorNeedsScroll: false,
    });
  });
});

describe("#watchDevicePixelRatio", () => {
  it("notifies when the current DPR's query stops matching (§10.1)", () => {
    const queries = fakeQueries();
    const changes = fakeRuns();
    watchDevicePixelRatio({
      currentDpr: () => 1,
      matchMedia: queries.matchMedia,
      onChange: changes.run,
    });

    queries.fire("(resolution: 1dppx)");

    assert.equal(changes.count, 1);
  });

  it("re-subscribes to the new DPR's query after a change (§10.1)", () => {
    const queries = fakeQueries();
    const changes = fakeRuns();
    watchDevicePixelRatio({
      currentDpr: () => queries.dpr,
      matchMedia: queries.matchMedia,
      onChange: changes.run,
    });
    queries.dpr = 2;
    queries.fire("(resolution: 1dppx)");

    assert.deepEqual(queries.createdQueries, [
      "(resolution: 1dppx)",
      "(resolution: 2dppx)",
    ]);
    assert.deepEqual(queries.listenerCounts.get("(resolution: 1dppx)"), 0);
    assert.deepEqual(queries.listenerCounts.get("(resolution: 2dppx)"), 1);

    queries.fire("(resolution: 2dppx)");
    assert.equal(changes.count, 2);
  });

  it("stops listening once the watcher is stopped (§10.1)", () => {
    const queries = fakeQueries();
    const changes = fakeRuns();
    const stop = watchDevicePixelRatio({
      currentDpr: () => 1,
      matchMedia: queries.matchMedia,
      onChange: changes.run,
    });

    stop();
    queries.fire("(resolution: 1dppx)");

    assert.deepEqual(queries.listenerCounts.get("(resolution: 1dppx)"), 0);
    assert.equal(changes.count, 0);
  });
});

function fakeRuns() {
  let count = 0;

  return {
    get count(): number {
      return count;
    },
    run: (): void => {
      count += 1;
    },
  };
}

function fakeQueries() {
  interface FakeQuery {
    listeners: Set<() => void>;
  }

  const byQuery = new Map<string, FakeQuery>();
  const createdQueries: string[] = [];
  const listenerCounts = new Map<string, number>();

  const query = (name: string): FakeQuery => {
    const existing = byQuery.get(name);
    if (existing !== undefined) return existing;

    const fresh: FakeQuery = { listeners: new Set() };
    byQuery.set(name, fresh);
    return fresh;
  };

  return {
    dpr: 1,
    createdQueries,
    listenerCounts,
    matchMedia: (name: string) => {
      createdQueries.push(name);
      const fake = query(name);
      return {
        addEventListener: (_type: "change", listener: () => void) => {
          fake.listeners.add(listener);
          listenerCounts.set(name, fake.listeners.size);
        },
        removeEventListener: (_type: "change", listener: () => void) => {
          fake.listeners.delete(listener);
          listenerCounts.set(name, fake.listeners.size);
        },
      };
    },
    fire: (name: string): void => {
      const fake = query(name);
      for (const listener of Array.from(fake.listeners)) listener();
    },
  };
}

describe("#createScreenLayoutStore", () => {
  it("publishes the empty layout, unmeasured, before the first refresh", () => {
    const store = createStore();

    assert.deepEqual(store.getSnapshot(), {
      layout: {
        mdRows: [lineOf("ab")],
        geometry: { cellW: 0, cellH: 0, cols: 0, rows: 0, gutterCols: 0 },
        screenRows: [],
        windowHeight: 0,
        contentHeight: 0,
      },
      measured: false,
    });
  });

  it("publishes the wrapped layout, measured, on refresh (§10.1, §10.3)", () => {
    const store = createStore();

    store.refresh(measuredDefault());

    assert.deepEqual(store.getSnapshot(), {
      layout: {
        mdRows: [lineOf("ab")],
        geometry: { cellW: 10, cellH: 20, cols: 4, rows: 2, gutterCols: 4 },
        screenRows: [
          {
            fromMdRow: 0,
            fromMdCol: 0,
            cells: cellsOf("ab", 4),
            usedCols: 2,
          },
        ],
        windowHeight: 40,
        contentHeight: 20,
      },
      measured: true,
    });
  });

  it("keeps the measured fact on a later refresh", () => {
    const store = createStore();

    store.refresh(measuredDefault());
    store.refresh({
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 120, height: 60 },
    });

    assert.deepEqual(store.getSnapshot(), {
      layout: {
        mdRows: [lineOf("ab")],
        geometry: { cellW: 10, cellH: 20, cols: 8, rows: 2, gutterCols: 4 },
        screenRows: [
          {
            fromMdRow: 0,
            fromMdCol: 0,
            cells: cellsOf("ab", 8),
            usedCols: 2,
          },
        ],
        windowHeight: 40,
        contentHeight: 20,
      },
      measured: true,
    });
  });

  it("notifies subscribers on publish until they unsubscribe (§10.4)", () => {
    const notifications = fakeRuns();
    const store = createStore();
    const unsubscribe = store.subscribe(notifications.run);

    store.refresh(measuredDefault());
    assert.equal(notifications.count, 1);

    unsubscribe();
    store.refresh(measuredDefault());
    assert.equal(notifications.count, 1);
  });

  it("attempts no reveal while there is nothing to reveal against, and flushes one once the first layout is measured", () => {
    const harness = createStoreHarness();

    harness.flush();
    harness.refresh();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });

  it("flushes a cursor reveal on the first layout (§10.5)", () => {
    const harness = createStoreHarness();

    harness.refresh();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });

  it("keeps the cursor reveal pending while a flush cannot reveal it (§10.5)", () => {
    const harness = createStoreHarness();

    harness.recorder.setRevealSucceeds(false);
    harness.refresh();
    harness.flush();
    harness.recorder.setRevealSucceeds(true);
    harness.flush();

    assert.deepEqual(harness.recorder.calls, [
      "tryRevealCursor",
      "tryRevealCursor",
    ]);
  });

  it("flushes a cursor reveal when the cell size changes (§10.3, §10.5)", () => {
    const harness = createStoreHarness();

    harness.refresh();
    harness.setCellSize({ cellW: 9, cellH: 20 });
    harness.refresh();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });

  it("flushes a cursor reveal when only the viewport rows change (§10.5)", () => {
    const harness = createStoreHarness();

    harness.refresh();
    harness.setBox({ width: 80, height: 80 });
    harness.refresh();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });

  it("flushes a cursor reveal when only the columns change (§10.5)", () => {
    const harness = createStoreHarness();

    harness.refresh();
    harness.setBox({ width: 100, height: 60 });
    harness.refresh();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });

  it("flushes one cursor reveal when the cell size and the viewport rows change together", () => {
    const harness = createStoreHarness();

    harness.refresh();
    harness.setCellSize({ cellW: 9, cellH: 20 });
    harness.refresh();
    harness.setBox({ width: 80, height: 80 });
    harness.refresh();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });

  it("keeps pending work until a flush and clears it afterwards", () => {
    const harness = createStoreHarness();

    harness.refresh();
    harness.setBox({ width: 80, height: 80 });
    harness.refresh();
    harness.refresh();
    harness.flush();
    harness.flush();

    assert.deepEqual(harness.recorder.calls, ["tryRevealCursor"]);
  });
});

function createStoreHarness() {
  const initial = measuredDefault();
  let cellSize: CellSize = initial.cellSize;
  let box: ContainerBox = initial.box;
  const store = createStore();
  const recorder = createLayoutEffectsRecorder();

  return {
    recorder,
    refresh: () => {
      store.refresh({ cellSize, box });
    },
    flush: () => {
      store.flush(recorder.effects);
    },
    setCellSize: (next: CellSize) => {
      cellSize = next;
    },
    setBox: (next: ContainerBox) => {
      box = next;
    },
  };
}

function createLayoutEffectsRecorder() {
  const calls: (keyof LayoutEffects)[] = [];
  let revealSucceeds = true;
  return {
    calls,
    setRevealSucceeds: (succeeds: boolean) => {
      revealSucceeds = succeeds;
    },
    effects: {
      tryRevealCursor: () => {
        calls.push("tryRevealCursor");
        return revealSucceeds;
      },
    },
  };
}

function createStore(overrides?: { mdRows?: MdRow[] }) {
  return createScreenLayoutStore({
    mdRows: overrides?.mdRows ?? [lineOf("ab")],
  });
}

function measuredDefault() {
  return {
    cellSize: { cellW: 10, cellH: 20 },
    box: { width: 80, height: 60 },
  };
}
