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
import { layoutScreenRows, type Viewport } from "#src/client/geometry.ts";
import type { MdLine } from "#src/shared/types.ts";

function lineOf(text: string): MdLine {
  return Array.from(text, (ch) => ({ ch, group: "text" as const }));
}

const PAGE_LINES: MdLine[] = [
  lineOf("alpha beta gamma"),
  [],
  lineOf("one two"),
];
const PAGE_ROWS = layoutScreenRows(PAGE_LINES, 6);
const INDENTED_LINES: MdLine[] = [lineOf("  deep"), lineOf("   "), []];
const INDENTED_ROWS = layoutScreenRows(INDENTED_LINES, 10);

function viewport(rows: number, topScreenRow = 0): Viewport {
  return { topScreenRow, rows };
}

function move(motion: Motion, mdCursor: MdCursor, rows = 6): MdCursor {
  return moveMdCursor({
    mdLines: PAGE_LINES,
    screenRows: PAGE_ROWS,
    mdCursor,
    motion,
    viewport: viewport(rows),
  });
}

function moveIndented(motion: Motion, mdCursor: MdCursor): MdCursor {
  return moveMdCursor({
    mdLines: INDENTED_LINES,
    screenRows: INDENTED_ROWS,
    mdCursor,
    motion,
    viewport: viewport(2),
  });
}

describe("#toScreenCursor", () => {
  it("puts an MdCursor on the ScreenRow of its MdLine that holds its MdCell", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdLine: 0, mdCol: 7, desiredColumn: 7 },
      }),
      { screenRow: 1, screenCol: 1 },
    );
  });

  it("puts an MdCursor on an empty MdLine's blank ScreenRow at cell 0", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdLine: 1, mdCol: 0, desiredColumn: 0 },
      }),
      { screenRow: 3, screenCol: 0 },
    );
  });

  it("puts an MdCursor on the last MdCell of the MdLine's final ScreenRow", () => {
    assert.deepEqual(
      toScreenCursor(PAGE_ROWS, {
        mdCursor: { mdLine: 2, mdCol: 6, desiredColumn: 2 },
      }),
      { screenRow: 5, screenCol: 2 },
    );
  });
});

describe("#toMdCursor", () => {
  it("reads back the logical position and the landed screen column", () => {
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screenCursor: { screenRow: 5, screenCol: 2 },
      }),
      {
        mdLine: 2,
        mdCol: 6,
        desiredColumn: 2,
      },
    );
  });

  it("clamps a cell past the ScreenRow's last MdCell onto it, re-setting desiredColumn", () => {
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screenCursor: { screenRow: 5, screenCol: 4 },
      }),
      {
        mdLine: 2,
        mdCol: 6,
        desiredColumn: 2,
      },
    );
  });

  it("puts any cell of a blank ScreenRow at col 0", () => {
    assert.deepEqual(
      toMdCursor(PAGE_ROWS, {
        screenCursor: { screenRow: 3, screenCol: 3 },
      }),
      {
        mdLine: 1,
        mdCol: 0,
        desiredColumn: 0,
      },
    );
  });
});

describe("#moveMdCursor", () => {
  describe("when moving down by ScreenRow", () => {
    it("lands at desiredColumn, keeping desiredColumn unclamped so the way back restores it", () => {
      const down = move("down", { mdLine: 0, mdCol: 0, desiredColumn: 5 });

      assert.deepEqual(down, { mdLine: 0, mdCol: 10, desiredColumn: 5 });
      assert.deepEqual(move("down", down), {
        mdLine: 0,
        mdCol: 15,
        desiredColumn: 5,
      });
      assert.deepEqual(move("up", move("down", down)), {
        mdLine: 0,
        mdCol: 10,
        desiredColumn: 5,
      });
    });

    it("lands at col 0 on an empty MdLine's blank ScreenRow", () => {
      assert.deepEqual(
        move("down", { mdLine: 0, mdCol: 11, desiredColumn: 3 }),
        {
          mdLine: 1,
          mdCol: 0,
          desiredColumn: 3,
        },
      );
    });

    it("clamps at the Document's last ScreenRow", () => {
      assert.deepEqual(
        move("down", { mdLine: 2, mdCol: 4, desiredColumn: 0 }),
        {
          mdLine: 2,
          mdCol: 4,
          desiredColumn: 0,
        },
      );
    });
  });

  describe("when moving up by ScreenRow", () => {
    it("clamps at the Document's first ScreenRow", () => {
      assert.deepEqual(move("up", { mdLine: 0, mdCol: 0, desiredColumn: 0 }), {
        mdLine: 0,
        mdCol: 0,
        desiredColumn: 0,
      });
    });

    it("crosses an MdLine boundary onto the previous MdLine's last ScreenRow", () => {
      assert.deepEqual(move("up", { mdLine: 2, mdCol: 0, desiredColumn: 0 }), {
        mdLine: 1,
        mdCol: 0,
        desiredColumn: 0,
      });
    });
  });

  describe("when moving left", () => {
    it("crosses an ScreenRow break to the previous ScreenRow's last MdCell", () => {
      assert.deepEqual(
        move("left", { mdLine: 0, mdCol: 6, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 5,
          desiredColumn: 5,
        },
      );
    });

    it("clamps at the MdLine's first MdCell", () => {
      assert.deepEqual(
        move("left", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });
  });

  describe("when moving right", () => {
    it("crosses an ScreenRow break to the next ScreenRow's first MdCell", () => {
      assert.deepEqual(
        move("right", { mdLine: 0, mdCol: 5, desiredColumn: 5 }),
        {
          mdLine: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("clamps at the MdLine's last MdCell, setting desiredColumn to the landed screen column", () => {
      assert.deepEqual(
        move("right", { mdLine: 0, mdCol: 15, desiredColumn: 9 }),
        {
          mdLine: 0,
          mdCol: 15,
          desiredColumn: 4,
        },
      );
    });
  });

  describe("when jumping within the MdLine", () => {
    it("takes 0 to the MdLine's first MdCell", () => {
      assert.deepEqual(
        move("line-start", { mdLine: 0, mdCol: 7, desiredColumn: 1 }),
        {
          mdLine: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes ^ to the first non-blank MdCell", () => {
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          mdLine: 0,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdLine: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes ^ to the last MdCell of an all-blank MdLine", () => {
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          mdLine: 1,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdLine: 1, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes ^ to col 0 of an empty MdLine", () => {
      assert.deepEqual(
        moveIndented("line-first-non-blank", {
          mdLine: 2,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdLine: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("takes $ to the logical MdLine's last MdCell, not the current ScreenRow's", () => {
      assert.deepEqual(
        move("line-end", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 15,
          desiredColumn: 4,
        },
      );
    });
  });

  describe("when moving by word", () => {
    it("takes w to the first MdCell of the next word", () => {
      assert.deepEqual(
        move("word-forward", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("takes w across a blank MdLine to the next word", () => {
      assert.deepEqual(
        move("word-forward", { mdLine: 0, mdCol: 11, desiredColumn: 0 }),
        { mdLine: 2, mdCol: 0, desiredColumn: 0 },
      );
    });

    it("clamps w at the Document's last MdCell", () => {
      assert.deepEqual(
        move("word-forward", { mdLine: 2, mdCol: 4, desiredColumn: 0 }),
        {
          mdLine: 2,
          mdCol: 6,
          desiredColumn: 2,
        },
      );
    });

    it("takes b to the first MdCell of the previous word across MdLines", () => {
      assert.deepEqual(
        move("word-back", { mdLine: 2, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 11,
          desiredColumn: 0,
        },
      );
    });

    it("clamps b at the Document's first MdCell", () => {
      assert.deepEqual(
        move("word-back", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("takes e to the last MdCell of the current word", () => {
      assert.deepEqual(
        move("word-end", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 4,
          desiredColumn: 4,
        },
      );
    });

    it("takes e from a blank to the last MdCell of the next word", () => {
      assert.deepEqual(
        move("word-end", { mdLine: 0, mdCol: 5, desiredColumn: 5 }),
        {
          mdLine: 0,
          mdCol: 9,
          desiredColumn: 3,
        },
      );
    });
  });

  describe("when jumping to the Document's ends", () => {
    it("takes gg to the first MdLine's first non-blank MdCell", () => {
      assert.deepEqual(
        moveIndented("document-start", {
          mdLine: 2,
          mdCol: 0,
          desiredColumn: 0,
        }),
        { mdLine: 0, mdCol: 2, desiredColumn: 2 },
      );
    });

    it("takes G to the last MdLine's first non-blank MdCell", () => {
      assert.deepEqual(
        move("document-end", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 2,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });
  });

  describe("when paging half a screen", () => {
    it("moves Ctrl-D floor(rows / 2) ScreenRows down, honouring desiredColumn", () => {
      assert.deepEqual(
        move("half-page-down", { mdLine: 0, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 1,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-D at least one ScreenRow on a one-ScreenRow screen", () => {
      assert.deepEqual(
        move("half-page-down", { mdLine: 0, mdCol: 0, desiredColumn: 0 }, 1),
        { mdLine: 0, mdCol: 6, desiredColumn: 0 },
      );
    });

    it("clamps Ctrl-D at the Document's last ScreenRow", () => {
      assert.deepEqual(
        move("half-page-down", { mdLine: 2, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 2,
          mdCol: 4,
          desiredColumn: 0,
        },
      );
    });

    it("moves Ctrl-U floor(rows / 2) ScreenRows up", () => {
      assert.deepEqual(
        move("half-page-up", { mdLine: 2, mdCol: 0, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 6,
          desiredColumn: 0,
        },
      );
    });

    it("clamps Ctrl-U at the Document's first ScreenRow", () => {
      assert.deepEqual(
        move("half-page-up", { mdLine: 0, mdCol: 6, desiredColumn: 0 }),
        {
          mdLine: 0,
          mdCol: 0,
          desiredColumn: 0,
        },
      );
    });
  });
});

describe("#settleMdCursor", () => {
  it("moves the MdCursor the ScreenRows the scroll moved, at its desired column", () => {
    assert.deepEqual(
      settleMdCursor(PAGE_ROWS, {
        mdCursor: { mdLine: 0, mdCol: 0, desiredColumn: 0 },
        previousViewport: viewport(6, 0),
        nextViewport: viewport(6, 1),
      }),
      { mdLine: 0, mdCol: 6, desiredColumn: 0 },
    );
  });

  it("clamps the desired column to the landed ScreenRow and re-sets desiredColumn to it", () => {
    assert.deepEqual(
      settleMdCursor(PAGE_ROWS, {
        mdCursor: { mdLine: 0, mdCol: 0, desiredColumn: 5 },
        previousViewport: viewport(6, 0),
        nextViewport: viewport(6, 1),
      }),
      { mdLine: 0, mdCol: 10, desiredColumn: 4 },
    );
  });

  it("clamps the landed ScreenRow at the Document's first ScreenRow", () => {
    assert.deepEqual(
      settleMdCursor(PAGE_ROWS, {
        mdCursor: { mdLine: 0, mdCol: 3, desiredColumn: 3 },
        previousViewport: viewport(6, 2),
        nextViewport: viewport(6, 1),
      }),
      { mdLine: 0, mdCol: 3, desiredColumn: 3 },
    );
  });
});
