import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  moveMdCursor,
  settleMdCursor,
  toMdCursor,
  toScreenCursor,
  type MdCursor,
  type Motion,
} from "#src/client/cursor.ts";
import { layoutMdRows, type Viewport } from "#src/client/geometry.ts";
import type { MdLine } from "#src/shared/types.ts";

function lineOf(text: string): MdLine {
  return Array.from(text, (ch) => ({ ch, group: "text" as const }));
}

const PAGE_LINES: MdLine[] = [
  lineOf("alpha beta gamma"),
  [],
  lineOf("one two"),
];
const PAGE_ROWS = layoutMdRows(PAGE_LINES, 6);
const INDENTED_LINES: MdLine[] = [lineOf("  deep"), lineOf("   "), []];
const INDENTED_ROWS = layoutMdRows(INDENTED_LINES, 10);

function viewport(rows: number, topRow = 0): Viewport {
  return { topRow, rows };
}

function move(motion: Motion, cursor: MdCursor, rows = 6): MdCursor {
  return moveMdCursor({
    mdLines: PAGE_LINES,
    mdRows: PAGE_ROWS,
    cursor,
    motion,
    viewport: viewport(rows),
  });
}

function moveIndented(motion: Motion, cursor: MdCursor): MdCursor {
  return moveMdCursor({
    mdLines: INDENTED_LINES,
    mdRows: INDENTED_ROWS,
    cursor,
    motion,
    viewport: viewport(2),
  });
}

describe("#toScreenCursor", () => {
  it("puts an MdCursor on the MdRow of its MdLine that holds its MdCell", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        cursor: { line: 0, col: 7, desiredColumn: 7 },
        viewport: viewport(6),
      }),
      { row: 1, cell: 1 },
    );
  });

  it("puts an MdCursor on an empty MdLine's blank MdRow at cell 0", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        cursor: { line: 1, col: 0, desiredColumn: 0 },
        viewport: viewport(6),
      }),
      { row: 3, cell: 0 },
    );
  });

  it("puts an MdCursor on the last MdCell of the MdLine's final MdRow", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        cursor: { line: 2, col: 6, desiredColumn: 2 },
        viewport: viewport(6),
      }),
      { row: 5, cell: 2 },
    );
  });

  it("counts the row from the Viewport's topRow, going negative for an off-screen MdCursor", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        cursor: { line: 2, col: 4, desiredColumn: 0 },
        viewport: viewport(4, 2),
      }),
      { row: 3, cell: 0 },
    );
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        cursor: { line: 0, col: 0, desiredColumn: 0 },
        viewport: viewport(4, 2),
      }),
      { row: -2, cell: 0 },
    );
  });
});

describe("#toMdCursor", () => {
  it("reads back the logical position and the landed screen column", () => {
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screen: { row: 5, cell: 2 },
        viewport: viewport(6),
      }),
      {
        line: 2,
        col: 6,
        desiredColumn: 2,
      },
    );
  });

  it("clamps a cell past the MdRow's last MdCell onto it, re-setting desiredColumn", () => {
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screen: { row: 5, cell: 4 },
        viewport: viewport(6),
      }),
      {
        line: 2,
        col: 6,
        desiredColumn: 2,
      },
    );
  });

  it("puts any cell of a blank MdRow at col 0", () => {
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screen: { row: 3, cell: 3 },
        viewport: viewport(6),
      }),
      {
        line: 1,
        col: 0,
        desiredColumn: 0,
      },
    );
  });
});

describe("#moveMdCursor", () => {
  describe("when moving down by MdRow", () => {
    it("lands at desiredColumn, keeping desiredColumn unclamped so the way back restores it", () => {
      const down = move("down", { line: 0, col: 0, desiredColumn: 5 });

      assert.deepEqual(down, { line: 0, col: 10, desiredColumn: 5 });
      assert.deepEqual(move("down", down), {
        line: 0,
        col: 15,
        desiredColumn: 5,
      });
      assert.deepEqual(move("up", move("down", down)), {
        line: 0,
        col: 10,
        desiredColumn: 5,
      });
    });

    it("lands at col 0 on an empty MdLine's blank MdRow", () => {
      assert.deepEqual(move("down", { line: 0, col: 11, desiredColumn: 3 }), {
        line: 1,
        col: 0,
        desiredColumn: 3,
      });
    });

    it("clamps at the Document's last MdRow", () => {
      assert.deepEqual(move("down", { line: 2, col: 4, desiredColumn: 0 }), {
        line: 2,
        col: 4,
        desiredColumn: 0,
      });
    });
  });

  describe("when moving up by MdRow", () => {
    it("clamps at the Document's first MdRow", () => {
      assert.deepEqual(move("up", { line: 0, col: 0, desiredColumn: 0 }), {
        line: 0,
        col: 0,
        desiredColumn: 0,
      });
    });

    it("crosses an MdLine boundary onto the previous MdLine's last MdRow", () => {
      assert.deepEqual(move("up", { line: 2, col: 0, desiredColumn: 0 }), {
        line: 1,
        col: 0,
        desiredColumn: 0,
      });
    });
  });

  describe("when moving left", () => {
    it("crosses an MdRow break to the previous MdRow's last MdCell", () => {
      assert.deepEqual(move("left", { line: 0, col: 6, desiredColumn: 0 }), {
        line: 0,
        col: 5,
        desiredColumn: 5,
      });
    });

    it("clamps at the MdLine's first MdCell", () => {
      assert.deepEqual(move("left", { line: 0, col: 0, desiredColumn: 0 }), {
        line: 0,
        col: 0,
        desiredColumn: 0,
      });
    });
  });

  describe("when moving right", () => {
    it("crosses an MdRow break to the next MdRow's first MdCell", () => {
      assert.deepEqual(move("right", { line: 0, col: 5, desiredColumn: 5 }), {
        line: 0,
        col: 6,
        desiredColumn: 0,
      });
    });

    it("clamps at the MdLine's last MdCell, setting desiredColumn to the landed screen column", () => {
      assert.deepEqual(move("right", { line: 0, col: 15, desiredColumn: 9 }), {
        line: 0,
        col: 15,
        desiredColumn: 4,
      });
    });
  });

  describe("when jumping within the MdLine", () => {
    it("takes 0 to the MdLine's first MdCell", () => {
      assert.deepEqual(
        move("line-start", { line: 0, col: 7, desiredColumn: 1 }),
        {
          line: 0,
          col: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes ^ to the first non-blank MdCell", () => {
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          line: 0,
          col: 0,
          desiredColumn: 0,
        }),
        { line: 0, col: 2, desiredColumn: 2 },
      );
    });

    it("takes ^ to the last MdCell of an all-blank MdLine", () => {
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          line: 1,
          col: 0,
          desiredColumn: 0,
        }),
        { line: 1, col: 2, desiredColumn: 2 },
      );
    });

    it("takes ^ to col 0 of an empty MdLine", () => {
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          line: 2,
          col: 0,
          desiredColumn: 0,
        }),
        { line: 2, col: 0, desiredColumn: 0 },
      );
    });

    it("takes $ to the logical MdLine's last MdCell, not the current MdRow's", () => {
      assert.deepEqual(
        move("line-end", { line: 0, col: 0, desiredColumn: 0 }),
        {
          line: 0,
          col: 15,
          desiredColumn: 4,
        },
      );
    });
  });

  describe("when moving by word", () => {
    it("takes w to the first MdCell of the next word", () => {
      assert.deepEqual(
        move("word-forward", { line: 0, col: 0, desiredColumn: 0 }),
        {
          line: 0,
          col: 6,
          desiredColumn: 0,
        },
      );
    });

    it("takes w across a blank MdLine to the next word", () => {
      assert.deepEqual(
        move("word-forward", { line: 0, col: 11, desiredColumn: 0 }),
        { line: 2, col: 0, desiredColumn: 0 },
      );
    });

    it("clamps w at the Document's last MdCell", () => {
      assert.deepEqual(
        move("word-forward", { line: 2, col: 4, desiredColumn: 0 }),
        {
          line: 2,
          col: 6,
          desiredColumn: 2,
        },
      );
    });

    it("takes b to the first MdCell of the previous word across MdLines", () => {
      assert.deepEqual(
        move("word-back", { line: 2, col: 0, desiredColumn: 0 }),
        {
          line: 0,
          col: 11,
          desiredColumn: 0,
        },
      );
    });

    it("clamps b at the Document's first MdCell", () => {
      assert.deepEqual(
        move("word-back", { line: 0, col: 0, desiredColumn: 0 }),
        {
          line: 0,
          col: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes e to the last MdCell of the current word", () => {
      assert.deepEqual(
        move("word-end", { line: 0, col: 0, desiredColumn: 0 }),
        {
          line: 0,
          col: 4,
          desiredColumn: 4,
        },
      );
    });

    it("takes e from a blank to the last MdCell of the next word", () => {
      assert.deepEqual(
        move("word-end", { line: 0, col: 5, desiredColumn: 5 }),
        {
          line: 0,
          col: 9,
          desiredColumn: 3,
        },
      );
    });
  });

  describe("when jumping to the Document's ends", () => {
    it("takes gg to the first MdLine's first non-blank MdCell", () => {
      assert.deepEqual(
        moveIndented("document-start", { line: 2, col: 0, desiredColumn: 0 }),
        { line: 0, col: 2, desiredColumn: 2 },
      );
    });

    it("takes G to the last MdLine's first non-blank MdCell", () => {
      assert.deepEqual(
        move("document-end", { line: 0, col: 0, desiredColumn: 0 }),
        {
          line: 2,
          col: 0,
          desiredColumn: 0,
        },
      );
    });
  });

  describe("when paging half a screen", () => {
    it("moves Ctrl-D floor(rows / 2) MdRows down, honouring desiredColumn", () => {
      assert.deepEqual(
        move("half-page-down", { line: 0, col: 0, desiredColumn: 0 }),
        {
          line: 1,
          col: 0,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-D at least one MdRow on a one-MdRow screen", () => {
      assert.deepEqual(
        move("half-page-down", { line: 0, col: 0, desiredColumn: 0 }, 1),
        { line: 0, col: 6, desiredColumn: 0 },
      );
    });

    it("clamps Ctrl-D at the Document's last MdRow", () => {
      assert.deepEqual(
        move("half-page-down", { line: 2, col: 0, desiredColumn: 0 }),
        {
          line: 2,
          col: 4,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-U floor(rows / 2) MdRows up", () => {
      assert.deepEqual(
        move("half-page-up", { line: 2, col: 0, desiredColumn: 0 }),
        {
          line: 0,
          col: 6,
          desiredColumn: 0,
        },
      );
    });

    it("clamps Ctrl-U at the Document's first MdRow", () => {
      assert.deepEqual(
        move("half-page-up", { line: 0, col: 6, desiredColumn: 0 }),
        {
          line: 0,
          col: 0,
          desiredColumn: 0,
        },
      );
    });
  });
});

describe("#settleMdCursor", () => {
  it("moves the MdCursor the MdRows the scroll moved, at its desired column", () => {
    assert.deepEqual(
      settleMdCursor(PAGE_ROWS, {
        cursor: { line: 0, col: 0, desiredColumn: 0 },
        previous: viewport(6, 0),
        next: viewport(6, 1),
      }),
      { line: 0, col: 6, desiredColumn: 0 },
    );
  });

  it("clamps the desired column to the landed MdRow and re-sets desiredColumn to it", () => {
    assert.deepEqual(
      settleMdCursor(PAGE_ROWS, {
        cursor: { line: 0, col: 0, desiredColumn: 5 },
        previous: viewport(6, 0),
        next: viewport(6, 1),
      }),
      { line: 0, col: 10, desiredColumn: 4 },
    );
  });

  it("clamps the landed MdRow at the Document's first MdRow", () => {
    assert.deepEqual(
      settleMdCursor(PAGE_ROWS, {
        cursor: { line: 0, col: 3, desiredColumn: 3 },
        previous: viewport(6, 2),
        next: viewport(6, 1),
      }),
      { line: 0, col: 3, desiredColumn: 3 },
    );
  });
});
