import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeStorage } from "#src/server/test-helpers.ts";
import { loadMdCursor, storeMdCursor } from "#src/client/cursor-storage.ts";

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
