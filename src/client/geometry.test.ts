import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fitScreenGeometry,
  layoutScreenRows,
  wrap,
} from "#src/client/geometry.ts";
import type { MdLine, ScreenCell } from "#src/shared/types.ts";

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

function lineOf(text: string): MdLine {
  return Array.from(text, (ch) => ({ ch, group: "text" as const }));
}

function cellsOf(text: string, cols: number): ScreenCell[] {
  return Array.from(text.padEnd(cols, " "), (ch) => ({
    ch,
    group: "text" as const,
  }));
}

describe("#wrap", () => {
  it("wraps an empty MdLine into one blank ScreenRow", () => {
    assert.deepEqual(wrap([], { cols: 4, fromMdLine: 0 }), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("", 4), usedCols: 0 },
    ]);
  });

  it("keeps an MdLine that fits on one ScreenRow, tail-padded to cols", () => {
    assert.deepEqual(wrap(lineOf("ab cd"), { cols: 10, fromMdLine: 0 }), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("ab cd", 10), usedCols: 5 },
    ]);
  });

  it("breaks at the last whitespace within cols, keeping the space as the ScreenRow's last ScreenCell", () => {
    assert.deepEqual(wrap(lineOf("hello world"), { cols: 8, fromMdLine: 0 }), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("hello ", 8), usedCols: 6 },
      { fromMdLine: 0, fromMdCol: 6, cells: cellsOf("world", 8), usedCols: 5 },
    ]);
  });

  it("breaks at the last whitespace of every chunk, resetting the search per ScreenRow", () => {
    assert.deepEqual(
      wrap(lineOf("hello world abcdefghijkl"), { cols: 8, fromMdLine: 0 }),
      [
        {
          fromMdLine: 0,
          fromMdCol: 0,
          cells: cellsOf("hello ", 8),
          usedCols: 6,
        },
        {
          fromMdLine: 0,
          fromMdCol: 6,
          cells: cellsOf("world ", 8),
          usedCols: 6,
        },
        {
          fromMdLine: 0,
          fromMdCol: 12,
          cells: cellsOf("abcdefgh", 8),
          usedCols: 8,
        },
        {
          fromMdLine: 0,
          fromMdCol: 20,
          cells: cellsOf("ijkl", 8),
          usedCols: 4,
        },
      ],
    );
  });

  it("breaks a token longer than cols at the edge", () => {
    assert.deepEqual(wrap(lineOf("abcdefghij"), { cols: 4, fromMdLine: 0 }), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("abcd", 4), usedCols: 4 },
      { fromMdLine: 0, fromMdCol: 4, cells: cellsOf("efgh", 4), usedCols: 4 },
      { fromMdLine: 0, fromMdCol: 8, cells: cellsOf("ij", 4), usedCols: 2 },
    ]);
  });

  it("keeps runs of spaces intact when the last whitespace in the chunk is chosen", () => {
    assert.deepEqual(wrap(lineOf("ab   cd"), { cols: 4, fromMdLine: 0 }), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("ab  ", 4), usedCols: 4 },
      { fromMdLine: 0, fromMdCol: 4, cells: cellsOf(" cd", 4), usedCols: 3 },
    ]);
  });

  it("keeps a trailing space in the final ScreenRow's length", () => {
    assert.deepEqual(wrap(lineOf("abc "), { cols: 3, fromMdLine: 0 }), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("abc", 3), usedCols: 3 },
      { fromMdLine: 0, fromMdCol: 3, cells: cellsOf(" ", 3), usedCols: 1 },
    ]);
  });

  it("carries each MdCell's group and link through to the ScreenRow's ScreenCells", () => {
    const linked: ScreenCell = {
      ch: "a",
      group: "markup.strong",
      link: "/about",
    };

    assert.deepEqual(wrap([linked], { cols: 4, fromMdLine: 0 }), [
      {
        fromMdLine: 0,
        fromMdCol: 0,
        cells: [linked, ...cellsOf("", 3)],
        usedCols: 1,
      },
    ]);
  });
});

describe("#layoutScreenRows", () => {
  it("flattens every MdLine's ScreenRows into screen order, each carrying its fromMdLine", () => {
    assert.deepEqual(
      layoutScreenRows([lineOf("ab cd"), lineOf("x"), lineOf("ef")], 4),
      [
        { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("ab ", 4), usedCols: 3 },
        { fromMdLine: 0, fromMdCol: 3, cells: cellsOf("cd", 4), usedCols: 2 },
        { fromMdLine: 1, fromMdCol: 0, cells: cellsOf("x", 4), usedCols: 1 },
        { fromMdLine: 2, fromMdCol: 0, cells: cellsOf("ef", 4), usedCols: 2 },
      ],
    );
  });

  it("gives an empty MdLine its own blank ScreenRow at its fromMdLine", () => {
    assert.deepEqual(layoutScreenRows([lineOf("a"), [], lineOf("b")], 2), [
      { fromMdLine: 0, fromMdCol: 0, cells: cellsOf("a", 2), usedCols: 1 },
      { fromMdLine: 1, fromMdCol: 0, cells: cellsOf("", 2), usedCols: 0 },
      { fromMdLine: 2, fromMdCol: 0, cells: cellsOf("b", 2), usedCols: 1 },
    ]);
  });

  it("gives no ScreenRows for an empty page", () => {
    assert.deepEqual(layoutScreenRows([], 4), []);
  });
});
