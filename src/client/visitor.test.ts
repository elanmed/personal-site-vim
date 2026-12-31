import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createVisitor, type VisitorSnapshot } from "#src/client/visitor.ts";
import {
  fakePointerQuery,
  fakeStorage,
  lineOf,
} from "#src/server/test-helpers.ts";
import type { MdRow } from "#src/shared/types.ts";

const MD_ROWS: MdRow[] = [lineOf("alpha"), [], lineOf("gamma")];
const FINE_POINTER = fakePointerQuery(false).matchMedia;

describe("#loadCursor", () => {
  it("returns nothing for a visitor who is not key-driven, even when an MdCursor is stored", () => {
    const visitor = createVisitor({
      storage: fakeStorage([
        ["cursor", '{"mdRow":2,"mdCol":3,"desiredColumn":3}'],
      ]),
      matchMedia: fakePointerQuery(true).matchMedia,
    });

    assert.equal(visitor.loadCursor({ mdRows: MD_ROWS }), null);
  });

  it("stops loading the stored MdCursor when the pointer turns coarse after the visitor is created", () => {
    const query = fakePointerQuery(false);
    const visitor = createVisitor({
      storage: fakeStorage([
        ["cursor", '{"mdRow":2,"mdCol":3,"desiredColumn":3}'],
      ]),
      matchMedia: query.matchMedia,
    });
    query.changePointer(true);

    assert.equal(visitor.loadCursor({ mdRows: MD_ROWS }), null);
  });

  it("loads a remembered MdCursor", () => {
    const visitor = createVisitor({
      storage: fakeStorage([
        ["cursor", '{"mdRow":2,"mdCol":4,"desiredColumn":4}'],
      ]),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadCursor({ mdRows: MD_ROWS }), {
      mdRow: 2,
      mdCol: 4,
      desiredColumn: 4,
    });
  });

  it("loads a stored MdCursor clamped to the Document", () => {
    const visitor = createVisitor({
      storage: fakeStorage([
        ["cursor", '{"mdRow":9,"mdCol":99,"desiredColumn":4}'],
      ]),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadCursor({ mdRows: MD_ROWS }), {
      mdRow: 2,
      mdCol: 4,
      desiredColumn: 4,
    });
  });

  it("loads the origin when nothing is stored", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadCursor({ mdRows: MD_ROWS }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("loads the origin when the stored MdCursor is not JSON", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["cursor", "not json"]]),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadCursor({ mdRows: MD_ROWS }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("loads the origin when a field of the stored MdCursor is missing", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["cursor", '{"mdRow":2,"mdCol":4}']]),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadCursor({ mdRows: MD_ROWS }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("loads the origin when a field of the stored MdCursor is not an index", () => {
    const visitor = createVisitor({
      storage: fakeStorage([
        ["cursor", '{"mdRow":-1,"mdCol":4,"desiredColumn":4}'],
      ]),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadCursor({ mdRows: MD_ROWS }), {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });
  });
});

describe("#rememberCursor", () => {
  it("remembers the MdCursor as JSON under the cursor key", () => {
    const storage = fakeStorage();
    const visitor = createVisitor({ storage, matchMedia: FINE_POINTER });

    visitor.rememberCursor({
      mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 4 },
    });

    assert.deepEqual(storage.writes, [
      ["cursor", '{"mdRow":2,"mdCol":4,"desiredColumn":4}'],
    ]);
  });
});

describe("#loadTop", () => {
  it("returns nothing for a visitor who is not key-driven, even when a top ScreenRow is stored for the route", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["top", '{"route":"/long","mdRow":4,"mdCol":2}']]),
      matchMedia: fakePointerQuery(true).matchMedia,
    });

    assert.equal(visitor.loadTop({ route: "/long" }), null);
  });

  it("loads the top ScreenRow of the route", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["top", '{"route":"/long","mdRow":4,"mdCol":2}']]),
      matchMedia: FINE_POINTER,
    });

    assert.deepEqual(visitor.loadTop({ route: "/long" }), {
      mdRow: 4,
      mdCol: 2,
    });
  });

  it("loads nothing when the stored top ScreenRow belongs to another route", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["top", '{"route":"/long","mdRow":4,"mdCol":2}']]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTop({ route: "/blog" }), null);
  });

  it("loads nothing when no top ScreenRow is stored", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTop({ route: "/" }), null);
  });

  it("loads nothing when the stored top ScreenRow is not JSON", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["top", "not json"]]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTop({ route: "/" }), null);
  });

  it("loads nothing when the stored top ScreenRow has no route", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["top", '{"mdRow":4,"mdCol":2}']]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTop({ route: "/" }), null);
  });

  it("loads nothing when a field of the stored top ScreenRow is not an index", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["top", '{"route":"/","mdRow":-1,"mdCol":2}']]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTop({ route: "/" }), null);
  });
});

describe("#rememberTop", () => {
  it("remembers the top ScreenRow's MdRow and MdCol with its route under the top key", () => {
    const storage = fakeStorage();
    const visitor = createVisitor({ storage, matchMedia: FINE_POINTER });

    visitor.rememberTop({ route: "/long", top: { mdRow: 4, mdCol: 2 } });

    assert.deepEqual(storage.writes, [
      ["top", '{"route":"/long","mdRow":4,"mdCol":2}'],
    ]);
  });
});

describe("#loadTheme", () => {
  it("loads a remembered theme", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["theme", "light"]]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTheme(), "light");
  });

  it("loads nothing when no theme is stored", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTheme(), null);
  });

  it("loads nothing when the stored theme is neither dark nor light", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["theme", "sepia"]]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.loadTheme(), null);
  });
});

describe("#rememberTheme", () => {
  it("remembers the theme under the theme key", () => {
    const storage = fakeStorage();
    const visitor = createVisitor({ storage, matchMedia: FINE_POINTER });

    visitor.rememberTheme({ theme: "light" });

    assert.deepEqual(storage.writes, [["theme", "light"]]);
  });
});

describe("#hasSeenNotice", () => {
  it("reports a visit that has already seen the notice", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["noticeSeen", "true"]]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.hasSeenNotice(), true);
  });

  it("reports a first visit when nothing is stored", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.hasSeenNotice(), false);
  });

  it("reports a first visit when the stored flag is not true", () => {
    const visitor = createVisitor({
      storage: fakeStorage([["noticeSeen", "yes"]]),
      matchMedia: FINE_POINTER,
    });

    assert.equal(visitor.hasSeenNotice(), false);
  });
});

describe("#markNoticeSeen", () => {
  it("marks the notice seen under the noticeSeen key", () => {
    const storage = fakeStorage();
    const visitor = createVisitor({ storage, matchMedia: FINE_POINTER });

    visitor.markNoticeSeen();

    assert.deepEqual(storage.writes, [["noticeSeen", "true"]]);
  });

  it("does not write again once the notice has been seen", () => {
    const storage = fakeStorage([["noticeSeen", "true"]]);
    const visitor = createVisitor({ storage, matchMedia: FINE_POINTER });

    visitor.markNoticeSeen();

    assert.deepEqual(storage.writes, []);
  });
});

describe("#getSnapshot", () => {
  it("reports a key-driven visitor when the visitor is on a fine pointer", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: fakePointerQuery(false).matchMedia,
    });

    assert.deepEqual(visitor.getSnapshot(), { keyDriven: true });
  });

  it("reports a visitor who is not key-driven when the visitor is on a coarse pointer", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: fakePointerQuery(true).matchMedia,
    });

    assert.deepEqual(visitor.getSnapshot(), { keyDriven: false });
  });

  it("reads the same snapshot object twice while the pointer mode stands still", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: fakePointerQuery(false).matchMedia,
    });

    assert.equal(visitor.getSnapshot(), visitor.getSnapshot());
  });
});

describe("#isKeyDriven", () => {
  it("reports a key-driven visitor when the visitor is on a fine pointer", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: fakePointerQuery(false).matchMedia,
    });

    assert.equal(visitor.isKeyDriven(), true);
  });

  it("reports a visitor who is not key-driven when the visitor is on a coarse pointer", () => {
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: fakePointerQuery(true).matchMedia,
    });

    assert.equal(visitor.isKeyDriven(), false);
  });
});

describe("#subscribe", () => {
  it("notifies the subscriber with the new snapshot when the pointer mode changes", () => {
    const query = fakePointerQuery(false);
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: query.matchMedia,
    });
    const snapshots: VisitorSnapshot[] = [];
    visitor.subscribe(() => {
      snapshots.push(visitor.getSnapshot());
    });

    query.changePointer(true);

    assert.deepEqual(snapshots, [{ keyDriven: false }]);
  });

  it("stops notifying when the subscriber has unsubscribed", () => {
    const query = fakePointerQuery(false);
    const visitor = createVisitor({
      storage: fakeStorage(),
      matchMedia: query.matchMedia,
    });
    const snapshots: VisitorSnapshot[] = [];
    const unsubscribe = visitor.subscribe(() => {
      snapshots.push(visitor.getSnapshot());
    });
    unsubscribe();

    query.changePointer(true);

    assert.deepEqual(snapshots, []);
  });
});
