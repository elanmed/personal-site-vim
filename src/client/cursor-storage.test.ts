import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeStorage } from "#src/server/test-helpers.ts";
import {
  loadMdCursor,
  loadViewportTop,
  storeMdCursor,
  storeViewportTop,
} from "#src/client/cursor-storage.ts";

describe("#storeMdCursor", () => {
  it("writes the MdCursor as JSON under the cursor key", () => {
    const storage = fakeStorage();

    storeMdCursor({
      storage,
      mdCursor: { mdRow: 4, mdCol: 9, desiredColumn: 3 },
    });

    assert.deepEqual(storage.writes, [
      ["cursor", '{"mdRow":4,"mdCol":9,"desiredColumn":3}'],
    ]);
  });
});

describe("#loadMdCursor", () => {
  it("reads back a stored MdCursor", () => {
    const storage = fakeStorage([
      ["cursor", '{"mdRow":4,"mdCol":9,"desiredColumn":3}'],
    ]);

    assert.deepEqual(loadMdCursor({ storage }), {
      mdRow: 4,
      mdCol: 9,
      desiredColumn: 3,
    });
  });

  it("returns the origin when nothing is stored", () => {
    assert.deepEqual(loadMdCursor({ storage: fakeStorage() }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("returns the origin when the stored value is not JSON", () => {
    const storage = fakeStorage([["cursor", "not json"]]);

    assert.deepEqual(loadMdCursor({ storage }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("returns the origin when a field of the stored MdCursor is missing", () => {
    const storage = fakeStorage([["cursor", '{"mdRow":4,"mdCol":9}']]);

    assert.deepEqual(loadMdCursor({ storage }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("returns the origin when a field of the stored MdCursor is not an index", () => {
    const storage = fakeStorage([
      ["cursor", '{"mdRow":-1,"mdCol":9,"desiredColumn":3.5}'],
    ]);

    assert.deepEqual(loadMdCursor({ storage }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });
});

describe("#storeViewportTop", () => {
  it("writes the top ScreenRow's MdRow and MdCol with its route under the top key", () => {
    const storage = fakeStorage();

    storeViewportTop({ storage, route: "/long", top: { mdRow: 4, mdCol: 2 } });

    assert.deepEqual(storage.writes, [
      ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
    ]);
  });
});

describe("#loadViewportTop", () => {
  it("reads back the top ScreenRow of the route", () => {
    const storage = fakeStorage([
      ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
    ]);

    assert.deepEqual(loadViewportTop({ storage, route: "/long" }), {
      mdRow: 4,
      mdCol: 2,
    });
  });

  it("returns nothing when the stored top ScreenRow belongs to another route", () => {
    const storage = fakeStorage([
      ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
    ]);

    assert.equal(loadViewportTop({ storage, route: "/blog" }), null);
  });

  it("returns nothing when no top ScreenRow is stored", () => {
    assert.equal(loadViewportTop({ storage: fakeStorage(), route: "/" }), null);
  });

  it("returns nothing when the stored top ScreenRow is not JSON", () => {
    const storage = fakeStorage([["top", "not json"]]);

    assert.equal(loadViewportTop({ storage, route: "/" }), null);
  });

  it("returns nothing when the stored top ScreenRow has no route", () => {
    const storage = fakeStorage([["top", '{"mdRow":4,"mdCol":2}']]);

    assert.equal(loadViewportTop({ storage, route: "/" }), null);
  });

  it("returns nothing when a field of the stored top ScreenRow is not an index", () => {
    const storage = fakeStorage([
      ["top", '{"route":"/","mdRow":-1,"mdCol":2}'],
    ]);

    assert.equal(loadViewportTop({ storage, route: "/" }), null);
  });
});
