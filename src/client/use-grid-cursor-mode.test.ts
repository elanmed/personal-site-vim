import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cursorModeAction } from "#src/client/use-grid-cursor-mode.ts";
import { fakeStorage, lineOf } from "#src/server/test-helpers.ts";
import type { MdRow } from "#src/shared/types.ts";

const MD_ROWS: MdRow[] = [lineOf("alpha"), [], lineOf("gamma")];

describe("#cursorModeAction", () => {
  it("clears the MdCursor for a coarse pointer, even when one is stored", () => {
    assert.deepEqual(
      cursorModeAction({
        coarsePointer: true,
        mdRows: MD_ROWS,
        storage: fakeStorage([
          ["cursor", JSON.stringify({ mdRow: 2, mdCol: 3, desiredColumn: 3 })],
        ]),
      }),
      { type: "cursor-mode", mdCursor: null },
    );
  });

  it("restores the stored MdCursor clamped to the Document for a fine pointer", () => {
    assert.deepEqual(
      cursorModeAction({
        coarsePointer: false,
        mdRows: MD_ROWS,
        storage: fakeStorage([
          ["cursor", JSON.stringify({ mdRow: 9, mdCol: 99, desiredColumn: 4 })],
        ]),
      }),
      {
        type: "cursor-mode",
        mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 4 },
      },
    );
  });

  it("starts at the Document's origin for a fine pointer with no stored cursor", () => {
    assert.deepEqual(
      cursorModeAction({
        coarsePointer: false,
        mdRows: MD_ROWS,
        storage: fakeStorage(),
      }),
      {
        type: "cursor-mode",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      },
    );
  });

  it("starts at the Document's origin for a fine pointer with an unreadable stored cursor", () => {
    assert.deepEqual(
      cursorModeAction({
        coarsePointer: false,
        mdRows: MD_ROWS,
        storage: fakeStorage([["cursor", "{not json"]]),
      }),
      {
        type: "cursor-mode",
        mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
      },
    );
  });
});
