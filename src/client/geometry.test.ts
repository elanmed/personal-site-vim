import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fitScreenGeometry,
  layoutScreenRows,
  recomputeScreenLayout,
  wrap,
  type ScreenLayout,
  type ScreenRow,
} from "#src/client/geometry.ts";
import type { MdRow, ScreenCell } from "#src/shared/types.ts";

describe("#fitScreenGeometry", () => {
  it("derives cols and rows from the container box, keeping one cellH for the status Row", () => {
    assert.deepEqual(
      fitScreenGeometry({ cellW: 10, cellH: 20 }, { width: 800, height: 420 }),
      { cellW: 10, cellH: 20, cols: 80, rows: 20 },
    );
  });

  it("floors a partial column and a partial Row", () => {
    assert.deepEqual(
      fitScreenGeometry({ cellW: 9, cellH: 18 }, { width: 100, height: 64 }),
      { cellW: 9, cellH: 18, cols: 11, rows: 2 },
    );
  });

  it("gives zero cols and rows for a box smaller than one cell", () => {
    assert.deepEqual(
      fitScreenGeometry({ cellW: 10, cellH: 20 }, { width: 5, height: 25 }),
      { cellW: 10, cellH: 20, cols: 0, rows: 0 },
    );
  });
});

function lineOf(text: string): MdRow {
  return Array.from(text, (ch) => ({ ch, group: "text" as const }));
}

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
  geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4 },
  screenRows: WRAPPED_ROWS,
  totalRows: 2,
  windowHeight: 80,
  contentHeight: 40,
};

describe("#recomputeScreenLayout", () => {
  it("fits cols and rows to the container box and wraps every MdRow on the first layout (§10.1, §10.3)", () => {
    // cols 8:
    // "ab cd   "
    assert.deepEqual(
      recomputeScreenLayout(MD_ROWS, {
        previous: null,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 80, height: 100 },
      }),
      {
        layout: {
          mdRows: MD_ROWS,
          geometry: { cellW: 10, cellH: 20, cols: 8, rows: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("ab cd", 8),
              usedCols: 5,
            },
          ],
          totalRows: 1,
          windowHeight: 80,
          contentHeight: 20,
        },
        cellSizeChanged: false,
        reapplyVisibility: false,
      },
    );
  });

  it("re-wraps every MdRow, totalRows and the pixel heights when cols changes (§10.3)", () => {
    // cols 8:
    // "ab cd   "
    assert.deepEqual(
      recomputeScreenLayout(MD_ROWS, {
        previous: PREVIOUS_LAYOUT,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 80, height: 100 },
      }),
      {
        layout: {
          mdRows: MD_ROWS,
          geometry: { cellW: 10, cellH: 20, cols: 8, rows: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("ab cd", 8),
              usedCols: 5,
            },
          ],
          totalRows: 1,
          windowHeight: 80,
          contentHeight: 20,
        },
        cellSizeChanged: false,
        reapplyVisibility: false,
      },
    );
  });

  it("re-wraps when the MdRows change at the same cols (§10.3)", () => {
    // cols 4:
    // "xy z"
    assert.deepEqual(
      recomputeScreenLayout([lineOf("xy z")], {
        previous: PREVIOUS_LAYOUT,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 40, height: 100 },
      }),
      {
        layout: {
          mdRows: [lineOf("xy z")],
          geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("xy z", 4),
              usedCols: 4,
            },
          ],
          totalRows: 1,
          windowHeight: 80,
          contentHeight: 20,
        },
        cellSizeChanged: false,
        reapplyVisibility: false,
      },
    );
  });

  it("re-wraps without re-applying the rows-only visibility rule when cols and rows change together (§10.3)", () => {
    // cols 8:
    // "ab cd   "
    assert.deepEqual(
      recomputeScreenLayout(MD_ROWS, {
        previous: PREVIOUS_LAYOUT,
        cellSize: { cellW: 10, cellH: 20 },
        box: { width: 80, height: 200 },
      }),
      {
        layout: {
          mdRows: MD_ROWS,
          geometry: { cellW: 10, cellH: 20, cols: 8, rows: 9 },
          screenRows: [
            {
              fromMdRow: 0,
              fromMdCol: 0,
              cells: cellsOf("ab cd", 8),
              usedCols: 5,
            },
          ],
          totalRows: 1,
          windowHeight: 180,
          contentHeight: 20,
        },
        cellSizeChanged: false,
        reapplyVisibility: false,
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
      box: { width: 40, height: 200 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 10, cellH: 20, cols: 4, rows: 9 },
        screenRows: WRAPPED_ROWS,
        totalRows: 2,
        windowHeight: 180,
        contentHeight: 40,
      },
      cellSizeChanged: false,
      reapplyVisibility: true,
    });
  });

  it("updates the cell size and pixel heights without re-wrapping when only the cell size changes and cols is unchanged (§10.3)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 9.5, cellH: 10 },
      box: { width: 40, height: 100 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 9.5, cellH: 10, cols: 4, rows: 9 },
        screenRows: WRAPPED_ROWS,
        totalRows: 2,
        windowHeight: 90,
        contentHeight: 20,
      },
      cellSizeChanged: true,
      reapplyVisibility: false,
    });
  });

  it("updates the cell size without resizing the window or re-wrapping when cell size changes but cols and rows stay (§10.3)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 9.5, cellH: 20 },
      box: { width: 40, height: 100 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 9.5, cellH: 20, cols: 4, rows: 4 },
        screenRows: WRAPPED_ROWS,
        totalRows: 2,
        windowHeight: 80,
        contentHeight: 40,
      },
      cellSizeChanged: true,
      reapplyVisibility: false,
    });
  });

  it("leaves the wrap, window and visibility alone when the geometry is unchanged (§10.3)", () => {
    // cols 4:
    // "ab "
    // "cd"
    const result = recomputeScreenLayout(MD_ROWS, {
      previous: PREVIOUS_LAYOUT,
      cellSize: { cellW: 10, cellH: 20 },
      box: { width: 40, height: 100 },
    });

    assert.equal(result.layout.screenRows, PREVIOUS_LAYOUT.screenRows);
    assert.deepEqual(result, {
      layout: {
        mdRows: MD_ROWS,
        geometry: { cellW: 10, cellH: 20, cols: 4, rows: 4 },
        screenRows: WRAPPED_ROWS,
        totalRows: 2,
        windowHeight: 80,
        contentHeight: 40,
      },
      cellSizeChanged: false,
      reapplyVisibility: false,
    });
  });
});
