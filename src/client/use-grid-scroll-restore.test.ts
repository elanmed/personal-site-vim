import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  restoreScroll,
  viewportTopForPointer,
} from "#src/client/use-grid-scroll-restore.ts";
import { layoutScreenRows, type ScreenLayout } from "#src/client/geometry.ts";
import { fakeStorage, lineOf } from "#src/server/test-helpers.ts";

describe("#viewportTopForPointer", () => {
  it("reads the route's stored top ScreenRow for a fine pointer", () => {
    assert.deepEqual(
      viewportTopForPointer({
        coarsePointer: false,
        route: "/long",
        storage: fakeStorage([
          ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
        ]),
      }),
      { mdRow: 4, mdCol: 2 },
    );
  });

  it("ignores the stored top ScreenRow for a coarse pointer", () => {
    assert.equal(
      viewportTopForPointer({
        coarsePointer: true,
        route: "/long",
        storage: fakeStorage([
          ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
        ]),
      }),
      null,
    );
  });

  it("returns nothing when the stored top ScreenRow belongs to another route", () => {
    assert.equal(
      viewportTopForPointer({
        coarsePointer: false,
        route: "/blog",
        storage: fakeStorage([
          ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
        ]),
      }),
      null,
    );
  });
});

const SCREEN_ROWS = layoutScreenRows([lineOf("alpha"), lineOf("beta")], 4);
const GEOMETRY = { cellW: 10, cellH: 20, cols: 4, rows: 2, gutterCols: 3 };
const RESTORE_LAYOUT: ScreenLayout = {
  mdRows: [lineOf("alpha"), lineOf("beta")],
  geometry: GEOMETRY,
  screenRows: SCREEN_ROWS,
  windowHeight: 40,
  contentHeight: 60,
};
const EMPTY_LAYOUT: ScreenLayout = {
  mdRows: [],
  geometry: GEOMETRY,
  screenRows: [],
  windowHeight: 40,
  contentHeight: 0,
};
const CURSOR = { mdRow: 1, mdCol: 0, desiredColumn: 0 };
const TOP = { mdRow: 1, mdCol: 0 };

describe("#restoreScroll", () => {
  it("scrolls the box to the restored offset and reports a restore (§12.1)", () => {
    const scroll = { scrollTop: 0 };

    assert.deepEqual(
      {
        restored: restoreScroll(scroll, {
          layout: RESTORE_LAYOUT,
          mdCursor: CURSOR,
          top: TOP,
        }),
        scrollTop: scroll.scrollTop,
      },
      { restored: true, scrollTop: 20 },
    );
  });

  it("leaves the box alone without a stored top", () => {
    const scroll = { scrollTop: 40 };

    assert.deepEqual(
      {
        restored: restoreScroll(scroll, {
          layout: RESTORE_LAYOUT,
          mdCursor: CURSOR,
          top: null,
        }),
        scrollTop: scroll.scrollTop,
      },
      { restored: false, scrollTop: 40 },
    );
  });

  it("leaves the box alone before the layout is measured", () => {
    const scroll = { scrollTop: 40 };

    assert.deepEqual(
      {
        restored: restoreScroll(scroll, {
          layout: null,
          mdCursor: CURSOR,
          top: TOP,
        }),
        scrollTop: scroll.scrollTop,
      },
      { restored: false, scrollTop: 40 },
    );
  });

  it("leaves the box alone without a cursor", () => {
    const scroll = { scrollTop: 40 };

    assert.deepEqual(
      {
        restored: restoreScroll(scroll, {
          layout: RESTORE_LAYOUT,
          mdCursor: null,
          top: TOP,
        }),
        scrollTop: scroll.scrollTop,
      },
      { restored: false, scrollTop: 40 },
    );
  });

  it("leaves the box alone when the document has no ScreenRows", () => {
    const scroll = { scrollTop: 40 };

    assert.deepEqual(
      {
        restored: restoreScroll(scroll, {
          layout: EMPTY_LAYOUT,
          mdCursor: CURSOR,
          top: TOP,
        }),
        scrollTop: scroll.scrollTop,
      },
      { restored: false, scrollTop: 40 },
    );
  });
});
