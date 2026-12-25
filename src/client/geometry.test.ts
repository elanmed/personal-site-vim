import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitGeometry, wrap } from "#src/client/geometry.ts";
import type { Char, Line } from "#src/shared/types.ts";

describe("#fitGeometry", () => {
  it("derives cols and rows from the container box, keeping one cellH for the status Row", () => {
    assert.deepEqual(
      fitGeometry({ cellW: 10, cellH: 20 }, { width: 800, height: 420 }),
      { cellW: 10, cellH: 20, cols: 80, rows: 20 },
    );
  });

  it("floors a partial column and a partial Row", () => {
    assert.deepEqual(
      fitGeometry({ cellW: 9, cellH: 18 }, { width: 100, height: 64 }),
      { cellW: 9, cellH: 18, cols: 11, rows: 2 },
    );
  });

  it("gives zero cols and rows for a box smaller than one cell", () => {
    assert.deepEqual(
      fitGeometry({ cellW: 10, cellH: 20 }, { width: 5, height: 25 }),
      { cellW: 10, cellH: 20, cols: 0, rows: 0 },
    );
  });
});

function lineOf(text: string): Line {
  return Array.from(text, (ch) => ({ ch, group: "text" as const }));
}

function cellsOf(text: string, cols: number): Char[] {
  return Array.from(text.padEnd(cols, " "), (ch) => ({
    ch,
    group: "text" as const,
  }));
}

describe("#wrap", () => {
  it("wraps an empty Line into one blank Row", () => {
    assert.deepEqual(wrap([], 4), [
      { startCol: 0, cells: cellsOf("", 4), length: 0 },
    ]);
  });

  it("keeps a Line that fits on one Row, tail-padded to cols", () => {
    assert.deepEqual(wrap(lineOf("ab cd"), 10), [
      { startCol: 0, cells: cellsOf("ab cd", 10), length: 5 },
    ]);
  });

  it("breaks at the last whitespace within cols, keeping the space as the Row's last Cell", () => {
    assert.deepEqual(wrap(lineOf("hello world"), 8), [
      { startCol: 0, cells: cellsOf("hello ", 8), length: 6 },
      { startCol: 6, cells: cellsOf("world", 8), length: 5 },
    ]);
  });

  it("breaks at the last whitespace of every chunk, resetting the search per Row", () => {
    assert.deepEqual(wrap(lineOf("hello world abcdefghijkl"), 8), [
      { startCol: 0, cells: cellsOf("hello ", 8), length: 6 },
      { startCol: 6, cells: cellsOf("world ", 8), length: 6 },
      { startCol: 12, cells: cellsOf("abcdefgh", 8), length: 8 },
      { startCol: 20, cells: cellsOf("ijkl", 8), length: 4 },
    ]);
  });

  it("breaks a token longer than cols at the edge", () => {
    assert.deepEqual(wrap(lineOf("abcdefghij"), 4), [
      { startCol: 0, cells: cellsOf("abcd", 4), length: 4 },
      { startCol: 4, cells: cellsOf("efgh", 4), length: 4 },
      { startCol: 8, cells: cellsOf("ij", 4), length: 2 },
    ]);
  });

  it("keeps runs of spaces intact when the last whitespace in the chunk is chosen", () => {
    assert.deepEqual(wrap(lineOf("ab   cd"), 4), [
      { startCol: 0, cells: cellsOf("ab  ", 4), length: 4 },
      { startCol: 4, cells: cellsOf(" cd", 4), length: 3 },
    ]);
  });

  it("keeps a trailing space in the final Row's length", () => {
    assert.deepEqual(wrap(lineOf("abc "), 3), [
      { startCol: 0, cells: cellsOf("abc", 3), length: 3 },
      { startCol: 3, cells: cellsOf(" ", 3), length: 1 },
    ]);
  });

  it("carries each Char's group and link through to the Row's Cells", () => {
    const linked: Char = { ch: "a", group: "markup.strong", link: "/about" };

    assert.deepEqual(wrap([linked], 4), [
      {
        startCol: 0,
        cells: [linked, ...cellsOf("", 3)],
        length: 1,
      },
    ]);
  });
});
