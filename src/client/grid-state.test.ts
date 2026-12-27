import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MdCursor } from "#src/client/cursor.ts";
import { layoutScreenRows, type Point } from "#src/client/geometry.ts";
import type { GridContext, GridState } from "#src/client/grid-state.ts";
import {
  initialState,
  selectStatusText,
  statusWidths,
  reducer,
} from "#src/client/grid-state.ts";
import type { KeyPress } from "#src/client/keys.ts";
import type { MdCell, MdRow } from "#src/shared/types.ts";

interface LinkCell {
  ch: string;
  link?: string;
}

interface StateOptions {
  mdCursor?: MdCursor;
  pointerDown?: Point | null;
  pending?: string;
  message?: string | null;
  helpOpen?: boolean;
}

interface ContextOptions {
  cols?: number;
  scrollTop?: number;
}

function rowOf(text: string): MdRow {
  return Array.from(text, (ch): MdCell => ({ ch, group: "text" }));
}

function linkedRowOf(cells: LinkCell[]): MdRow {
  return cells.map(({ ch, link }) =>
    link === undefined ? { ch, group: "text" } : { ch, group: "text", link },
  );
}

function rowsOf(count: number): MdRow[] {
  return Array.from({ length: count }, (_, index) =>
    rowOf(String.fromCharCode(97 + index)),
  );
}

function cursor(mdRow: number, mdCol: number): MdCursor {
  return { mdRow, mdCol, desiredColumn: mdCol };
}

function key(label: string): KeyPress {
  return { key: label, ctrlKey: false, metaKey: false, altKey: false };
}

function makeState(options: StateOptions): GridState {
  return {
    mdCursor: options.mdCursor ?? cursor(0, 0),
    pointerDown: options.pointerDown ?? null,
    pending: options.pending ?? "",
    message: options.message === undefined ? null : options.message,
    helpOpen: options.helpOpen ?? false,
  };
}

function contextOf(mdRows: MdRow[], options: ContextOptions = {}): GridContext {
  const cols = options.cols ?? 4;

  return {
    mdRows,
    screenRows: layoutScreenRows(mdRows, cols),
    geometry: { cellW: 10, cellH: 10, cols, rows: 3 },
    scrollTop: options.scrollTop ?? 0,
  };
}

describe("#initialState", () => {
  it("starts with no pending, message or pointer", () => {
    assert.deepEqual(initialState({ mdCursor: cursor(1, 2), helpOpen: true }), {
      mdCursor: cursor(1, 2),
      pointerDown: null,
      pending: "",
      message: null,
      helpOpen: true,
    });
  });
});

describe("#reducer", () => {
  describe("when a modifier key is pressed", () => {
    it("leaves the state alone and handles nothing", () => {
      const state = makeState({ mdCursor: cursor(0, 1), message: "old" });

      const result = reducer(state, {
        action: { type: "press", press: key("Shift"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, { state, effects: [], handled: false });
    });
  });

  describe("when the key is unknown", () => {
    it("shows unknown key and clears the message", () => {
      const result = reducer(
        makeState({ mdCursor: cursor(0, 1), message: "old" }),
        {
          action: { type: "press", press: key("x"), repeat: false },
          context: contextOf([rowOf("abcd")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 1),
          message: "unknown key: x",
        }),
        effects: [],
        handled: false,
      });
    });
  });

  describe("when the key starts a sequence", () => {
    it("holds it as pending", () => {
      const result = reducer(makeState({}), {
        action: { type: "press", press: key("g"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ pending: "g" }),
        effects: [],
        handled: false,
      });
    });
  });

  describe("when gf completes on a linked cell", () => {
    it("asks for the internal route", () => {
      const rows = [
        linkedRowOf([
          { ch: "[", link: "/about" },
          { ch: "a", link: "/about" },
        ]),
      ];

      const result = reducer(makeState({ pending: "g" }), {
        action: { type: "press", press: key("f"), repeat: false },
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "assign", route: "/about" }],
        handled: true,
      });
    });
  });

  describe("when gf completes on an external link", () => {
    it("asks to open the URL", () => {
      const rows = [linkedRowOf([{ ch: "h", link: "https://example.com/" }])];

      const result = reducer(makeState({ pending: "g" }), {
        action: { type: "press", press: key("f"), repeat: false },
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "open-external", url: "https://example.com/" }],
        handled: true,
      });
    });
  });

  describe("when gf completes on a cell with no link", () => {
    it("reports no link under cursor", () => {
      const result = reducer(makeState({ pending: "g" }), {
        action: { type: "press", press: key("f"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ message: "no link under cursor" }),
        effects: [],
        handled: true,
      });
    });
  });

  describe("when a motion key is pressed", () => {
    it("moves the cursor, clears the message and asks to persist it", () => {
      const result = reducer(
        makeState({ mdCursor: cursor(0, 1), message: "old" }),
        {
          action: { type: "press", press: key("j"), repeat: false },
          context: contextOf([rowOf("abcd"), rowOf("efgh")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(1, 1) }),
        effects: [{ type: "persist-cursor", mdCursor: cursor(1, 1) }],
        handled: true,
      });
    });
  });

  describe("when a motion moves the cursor past the viewport", () => {
    it("asks to scroll the revealed row into view", () => {
      const result = reducer(makeState({ mdCursor: cursor(2, 0) }), {
        action: { type: "press", press: key("j"), repeat: false },
        context: contextOf(rowsOf(5)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(3, 0) }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 1 },
          { type: "persist-cursor", mdCursor: cursor(3, 0) },
        ],
        handled: true,
      });
    });
  });

  describe("when the scroll is mid-row", () => {
    it("snaps the scroll offset before the motion", () => {
      const result = reducer(makeState({ mdCursor: cursor(3, 0) }), {
        action: { type: "press", press: key("j"), repeat: false },
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(4, 0) }),
        effects: [
          { type: "snap-scroll", scrollTop: 20 },
          { type: "persist-cursor", mdCursor: cursor(4, 0) },
        ],
        handled: true,
      });
    });
  });

  describe("when the theme key is pressed", () => {
    it("asks to toggle the theme", () => {
      const result = reducer(makeState({}), {
        action: { type: "press", press: key("t"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "toggle-theme" }],
        handled: true,
      });
    });
  });

  describe("when an action key repeats", () => {
    it("handles the press without acting", () => {
      const result = reducer(makeState({}), {
        action: { type: "press", press: key("t"), repeat: true },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [],
        handled: true,
      });
    });
  });

  describe("when the help key is pressed outside help", () => {
    it("opens the help dialog", () => {
      const result = reducer(makeState({}), {
        action: { type: "press", press: key("?"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ helpOpen: true }),
        effects: [],
        handled: true,
      });
    });
  });

  describe("when help is open", () => {
    it("closes on Esc, clears pending and marks help seen", () => {
      const result = reducer(makeState({ pending: "g", helpOpen: true }), {
        action: { type: "press", press: key("Escape"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "mark-help-seen" }],
        handled: true,
      });
    });

    it("closes on ? and marks help seen", () => {
      const result = reducer(makeState({ helpOpen: true }), {
        action: { type: "press", press: key("?"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "mark-help-seen" }],
        handled: true,
      });
    });

    it("ignores a repeat of ? but still handles the press", () => {
      const state = makeState({ helpOpen: true });

      const result = reducer(state, {
        action: { type: "press", press: key("?"), repeat: true },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, { state, effects: [], handled: true });
    });

    it("clears the message on an unbound key without acting", () => {
      const result = reducer(makeState({ helpOpen: true, message: "old" }), {
        action: { type: "press", press: key("j"), repeat: false },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ helpOpen: true }),
        effects: [],
        handled: false,
      });
    });
  });

  describe("when the scroll settles", () => {
    it("snaps the offset and clamps the cursor into view", () => {
      const result = reducer(makeState({ mdCursor: cursor(0, 0) }), {
        action: { type: "scroll-settled" },
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [
          { type: "snap-scroll", scrollTop: 20 },
          { type: "persist-cursor", mdCursor: cursor(2, 0) },
        ],
        handled: false,
      });
    });

    it("returns the same state when nothing changes", () => {
      const state = makeState({ mdCursor: cursor(3, 0) });

      const result = reducer(state, {
        action: { type: "scroll-settled" },
        context: contextOf(rowsOf(5), { scrollTop: 20 }),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, []);
    });
  });

  describe("when a click lands on a cell", () => {
    it("moves the cursor there, clears pending and drops the pointer", () => {
      const state = makeState({
        mdCursor: cursor(0, 0),
        pointerDown: { x: 15, y: 5 },
        pending: "g",
      });

      const result = reducer(state, {
        action: { type: "click", point: { x: 15, y: 5 } },
        context: contextOf([rowOf("abcd"), rowOf("efgh")]),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 1) }),
        effects: [{ type: "persist-cursor", mdCursor: cursor(0, 1) }],
        handled: false,
      });
    });

    it("clamps a click on filler to the row's last cell", () => {
      const result = reducer(makeState({ pointerDown: { x: 35, y: 0 } }), {
        action: { type: "click", point: { x: 35, y: 0 } },
        context: contextOf([rowOf("ab")]),
      });

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 3 },
        }),
        effects: [
          {
            type: "persist-cursor",
            mdCursor: { mdRow: 0, mdCol: 1, desiredColumn: 3 },
          },
        ],
        handled: false,
      });
    });

    it("ignores a click that drags past the threshold", () => {
      const state = makeState({ pointerDown: { x: 0, y: 0 } });

      const result = reducer(state, {
        action: { type: "click", point: { x: 5, y: 0 } },
        context: contextOf([rowOf("abcd"), rowOf("efgh")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [],
        handled: false,
      });
    });

    it("ignores a click while help is open", () => {
      const state = makeState({
        mdCursor: cursor(0, 1),
        pointerDown: { x: 15, y: 0 },
        helpOpen: true,
      });

      const result = reducer(state, {
        action: { type: "click", point: { x: 15, y: 0 } },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 1), helpOpen: true }),
        effects: [],
        handled: false,
      });
    });

    it("follows the link under the clicked cell", () => {
      const rows = [
        linkedRowOf([
          { ch: "[", link: "/about" },
          { ch: "a", link: "/about" },
        ]),
      ];

      const result = reducer(makeState({ pointerDown: { x: 15, y: 0 } }), {
        action: { type: "click", point: { x: 15, y: 0 } },
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 1) }),
        effects: [
          { type: "assign", route: "/about" },
          { type: "persist-cursor", mdCursor: cursor(0, 1) },
        ],
        handled: false,
      });
    });

    it("only settles when the click is outside the grid", () => {
      const result = reducer(makeState({ pointerDown: { x: 45, y: 0 } }), {
        action: { type: "click", point: { x: 45, y: 0 } },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [],
        handled: false,
      });
    });
  });

  describe("when the dialog closes itself", () => {
    it("clears pending and marks help seen", () => {
      const result = reducer(makeState({ pending: "g", helpOpen: true }), {
        action: { type: "help-closed" },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "mark-help-seen" }],
        handled: false,
      });
    });

    it("does nothing when help is already closed", () => {
      const state = makeState({});

      const result = reducer(state, {
        action: { type: "help-closed" },
        context: contextOf([rowOf("abcd")]),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, []);
    });
  });
});

describe("#selectStatusText", () => {
  it("shows the message when there is one", () => {
    const state = makeState({ message: "unknown key: x" });

    assert.equal(
      selectStatusText(state, {
        route: "/about",
        widths: statusWidths([rowOf("abcd")]),
      }),
      "unknown key: x",
    );
  });

  it("shows the route, position and mode", () => {
    const state = makeState({ mdCursor: cursor(1, 4) });

    assert.equal(
      selectStatusText(state, {
        route: "/about",
        widths: statusWidths([rowOf("a"), rowOf("abcde")]),
      }),
      "/about  2:5  NORMAL",
    );
  });

  it("pads the row and the column to the widths", () => {
    const state = makeState({});

    assert.equal(
      selectStatusText(state, {
        route: "/",
        widths: { rowWidth: 2, colWidth: 2 },
      }),
      "/   1:1   NORMAL",
    );
  });
});

describe("#statusWidths", () => {
  it("sizes from the last row number and the widest row", () => {
    const rows = Array.from({ length: 12 }, (_, index) =>
      index === 0 ? rowOf("abcdefghij") : rowOf("a"),
    );

    assert.deepEqual(statusWidths(rows), { rowWidth: 2, colWidth: 2 });
  });
});
