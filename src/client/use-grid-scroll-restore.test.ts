import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { viewportTopForPointer } from "#src/client/use-grid-scroll-restore.ts";
import { fakeStorage } from "#src/server/test-helpers.ts";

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
