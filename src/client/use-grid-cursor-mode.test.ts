import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cursorModeAction } from "#src/client/use-grid-cursor-mode.ts";
import { fakeStorage, fakeVisitor, lineOf } from "#src/server/test-helpers.ts";
import type { MdRow } from "#src/shared/types.ts";

const MD_ROWS: MdRow[] = [lineOf("alpha"), [], lineOf("gamma")];

describe("#cursorModeAction", () => {
  it("produces a cursor-mode action carrying the MdCursor the visitor loads", () => {
    assert.deepEqual(
      cursorModeAction(
        fakeVisitor({
          storage: fakeStorage([
            [
              "cursor",
              JSON.stringify({ mdRow: 9, mdCol: 99, desiredColumn: 4 }),
            ],
          ]),
        }),
        { mdRows: MD_ROWS },
      ),
      {
        type: "cursor-mode",
        mdCursor: { mdRow: 2, mdCol: 4, desiredColumn: 4 },
      },
    );
  });
});
