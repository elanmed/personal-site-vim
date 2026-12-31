import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emptyScreenLayout,
  type ScreenGeometry,
  type ScreenRow,
} from "#src/client/geometry.ts";
import { gridContext } from "#src/client/grid-context.ts";
import type { MdRow } from "#src/shared/types.ts";

const GEOMETRY: ScreenGeometry = {
  cellW: 10,
  cellH: 20,
  cols: 76,
  rows: 20,
  gutterCols: 4,
};

const MD_ROWS: MdRow[] = [[{ ch: "a", group: "text" }]];

const SCREEN_ROWS: ScreenRow[] = [
  {
    fromMdRow: 0,
    fromMdCol: 0,
    cells: [{ ch: "a", group: "text" }],
    usedCols: 1,
  },
];

describe("#gridContext", () => {
  it("returns nothing for a layout with no ScreenRows", () => {
    const layout = emptyScreenLayout(MD_ROWS);

    assert.deepEqual(
      gridContext({
        geometry: layout.geometry,
        mdRows: layout.mdRows,
        screenRows: layout.screenRows,
        scrollTop: 40,
      }),
      null,
    );
  });

  it("builds the Grid context from the geometry, Document rows, ScreenRows and scroll top", () => {
    assert.deepEqual(
      gridContext({
        geometry: GEOMETRY,
        mdRows: MD_ROWS,
        screenRows: SCREEN_ROWS,
        scrollTop: 40,
      }),
      {
        mdRows: [[{ ch: "a", group: "text" }]],
        screenRows: [
          {
            fromMdRow: 0,
            fromMdCol: 0,
            cells: [{ ch: "a", group: "text" }],
            usedCols: 1,
          },
        ],
        geometry: {
          cellW: 10,
          cellH: 20,
          cols: 76,
          rows: 20,
          gutterCols: 4,
        },
        scrollTop: 40,
      },
    );
  });
});
