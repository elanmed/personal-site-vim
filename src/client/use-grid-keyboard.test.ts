import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GridContext, GridState } from "#src/client/grid-state.ts";
import type { KeyPress } from "#src/client/keys.ts";
import { gridKeyPress } from "#src/client/use-grid-keyboard.ts";

const STATE: GridState = {
  mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
  pointerDown: null,
  pending: "",
  message: null,
  helpOpen: false,
  lastFind: null,
};

const CONTEXT: GridContext = {
  mdRows: [[{ ch: "a", group: "text" }]],
  screenRows: [
    {
      fromMdRow: 0,
      fromMdCol: 0,
      cells: [{ ch: "a", group: "text" }],
      usedCols: 1,
    },
  ],
  geometry: { cellW: 10, cellH: 20, cols: 76, rows: 20, gutterCols: 4 },
  scrollTop: 40,
};

function press(label: string): KeyPress {
  return { key: label, ctrlKey: false, metaKey: false, altKey: false };
}

describe("#gridKeyPress", () => {
  it("returns the press action with the context for an unbound key", () => {
    assert.deepEqual(
      gridKeyPress({
        state: STATE,
        press: press("x"),
        repeat: false,
        context: CONTEXT,
      }),
      {
        preventDefault: false,
        action: {
          type: "press",
          press: { key: "x", ctrlKey: false, metaKey: false, altKey: false },
          repeat: false,
          context: CONTEXT,
        },
      },
    );
  });

  it("prevents the default of a Space press the browser would scroll with", () => {
    assert.deepEqual(
      gridKeyPress({
        state: STATE,
        press: press(" "),
        repeat: true,
        context: CONTEXT,
      }),
      {
        preventDefault: true,
        action: {
          type: "press",
          press: { key: " ", ctrlKey: false, metaKey: false, altKey: false },
          repeat: true,
          context: CONTEXT,
        },
      },
    );
  });

  it("produces no action and prevents nothing when there is no context yet", () => {
    assert.deepEqual(
      gridKeyPress({
        state: STATE,
        press: press("j"),
        repeat: false,
        context: null,
      }),
      { preventDefault: false, action: null },
    );
  });
});
