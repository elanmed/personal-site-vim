import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FindMotion, MdCursor } from "#src/client/cursor.ts";
import { layoutScreenRows, type Point } from "#src/client/geometry.ts";
import type {
  GridAction,
  GridContext,
  GridEffect,
  GridState,
  LastFind,
} from "#src/client/grid-state.ts";
import {
  effectsOf,
  initialState,
  interruptsGlide,
  reducer,
  selectPressHandled,
  selectStatusText,
  statusWidths,
} from "#src/client/grid-state.ts";
import type { KeyPress } from "#src/client/keys.ts";
import type { MdCell, MdRow } from "#src/shared/types.ts";

interface LinkCell {
  ch: string;
  link?: string;
  newTab?: boolean;
}

interface StateOptions {
  mdCursor?: MdCursor | null;
  pointerDown?: Point | null;
  pending?: string;
  message?: string | null;
  lastFind?: LastFind | null;
}

interface ContextOptions {
  cols?: number;
  scrollTop?: number;
}

function rowOf(text: string): MdRow {
  return Array.from(text, (ch): MdCell => ({ ch, group: "text" }));
}

function linkedRowOf(cells: LinkCell[]): MdRow {
  return cells.map(({ ch, link, newTab }) => {
    if (link === undefined) return { ch, group: "text" };
    if (newTab === true) return { ch, group: "text", link, newTab: true };

    return { ch, group: "text", link };
  });
}

function rowsOf(count: number): MdRow[] {
  return Array.from({ length: count }, (_, index) =>
    rowOf(String.fromCharCode(97 + index)),
  );
}

function cursor(mdRow: number, mdCol: number): MdCursor {
  return { mdRow, mdCol, desiredColumn: mdCol };
}

function lastFind(char: string, motion: FindMotion): LastFind {
  return { char, motion };
}

function key(label: string): KeyPress {
  return { key: label, ctrlKey: false, metaKey: false, altKey: false };
}

function ctrlKey(label: string): KeyPress {
  return { key: label, ctrlKey: true, metaKey: false, altKey: false };
}

function makeState(options: StateOptions): GridState {
  return {
    mdCursor: options.mdCursor === undefined ? cursor(0, 0) : options.mdCursor,
    pointerDown: options.pointerDown ?? null,
    pending: options.pending ?? "",
    message: options.message === undefined ? null : options.message,
    lastFind: options.lastFind ?? null,
  };
}

function contextOf(mdRows: MdRow[], options: ContextOptions = {}): GridContext {
  const cols = options.cols ?? 4;

  return {
    mdRows,
    screenRows: layoutScreenRows(mdRows, cols),
    geometry: { cellW: 10, cellH: 10, cols, rows: 3, gutterCols: 4 },
    scrollTop: options.scrollTop ?? 0,
  };
}

function dispatchOf(
  state: GridState,
  action: GridAction,
): { state: GridState; effects: GridEffect[] } {
  const next = reducer(state, action);
  return { state: next, effects: effectsOf(state, action, next) };
}

describe("#initialState", () => {
  it("starts with no pending, message or pointer", () => {
    assert.deepEqual(initialState({ mdCursor: cursor(1, 2) }), {
      mdCursor: cursor(1, 2),
      pointerDown: null,
      pending: "",
      message: null,
      lastFind: null,
    });
  });

  it("starts with no cursor on a coarse pointer", () => {
    assert.deepEqual(initialState({ mdCursor: null }), {
      mdCursor: null,
      pointerDown: null,
      pending: "",
      message: null,
      lastFind: null,
    });
  });
});

describe("#reducer", () => {
  describe("when a modifier key is pressed", () => {
    it("leaves the state alone and reports no effects", () => {
      const state = makeState({ mdCursor: cursor(0, 1), message: "old" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("Shift"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, { state, effects: [] });
    });
  });

  describe("when the key is unknown", () => {
    it("shows unknown key and clears the message", () => {
      const result = dispatchOf(
        makeState({ mdCursor: cursor(0, 1), message: "old" }),
        {
          type: "press",
          press: key("x"),
          repeat: false,
          context: contextOf([rowOf("abcd")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 1),
          message: "unknown key: x",
        }),
        effects: [],
      });
    });
  });

  describe("when the key starts a sequence", () => {
    it("holds it as pending", () => {
      const result = dispatchOf(makeState({}), {
        type: "press",
        press: key("g"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ pending: "g" }),
        effects: [],
      });
    });
  });

  describe("when a count digit is pressed", () => {
    it("holds the digit as pending and appends the next digit", () => {
      const context = contextOf([rowOf("abcd")]);

      const first = dispatchOf(makeState({}), {
        type: "press",
        press: key("3"),
        repeat: false,
        context,
      });
      assert.deepEqual(first, {
        state: makeState({ pending: "3" }),
        effects: [],
      });

      const second = dispatchOf(first.state, {
        type: "press",
        press: key("0"),
        repeat: false,
        context,
      });
      assert.deepEqual(second, {
        state: makeState({ pending: "30" }),
        effects: [],
      });
    });

    it("holds a count and a g together as pending", () => {
      const result = dispatchOf(makeState({ pending: "3" }), {
        type: "press",
        press: key("g"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ pending: "3g" }),
        effects: [],
      });
    });
  });

  describe("when a counted motion fires", () => {
    it("repeats the motion and clears the count", () => {
      const result = dispatchOf(makeState({ pending: "3" }), {
        type: "press",
        press: key("j"),
        repeat: false,
        context: contextOf(rowsOf(5)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(3, 0) }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 1 },
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 0 },
            to: { screenRow: 3, screenCol: 0 },
          },
          { type: "persist-cursor", mdCursor: cursor(3, 0) },
        ],
      });
    });

    it("addresses an MdRow with a counted gg", () => {
      const result = dispatchOf(makeState({ pending: "3g" }), {
        type: "press",
        press: key("g"),
        repeat: false,
        context: contextOf(rowsOf(5)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 0 },
            to: { screenRow: 2, screenCol: 0 },
          },
          { type: "persist-cursor", mdCursor: cursor(2, 0) },
        ],
      });
    });

    it("drops a count before an absolute target", () => {
      const result = dispatchOf(
        makeState({ mdCursor: cursor(0, 3), pending: "3" }),
        {
          type: "press",
          press: key("^"),
          repeat: false,
          context: contextOf([rowOf("abcd")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 0) }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 3 },
            to: { screenRow: 0, screenCol: 0 },
          },
          { type: "persist-cursor", mdCursor: cursor(0, 0) },
        ],
      });
    });

    it("drops a stray count and runs the action", () => {
      const result = dispatchOf(makeState({ pending: "3g" }), {
        type: "press",
        press: key("t"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "toggle-theme" }],
      });
    });

    it("names only the key when a count precedes an unknown key", () => {
      const result = dispatchOf(makeState({ pending: "3" }), {
        type: "press",
        press: key("x"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ message: "unknown key: x" }),
        effects: [],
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

      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("f"),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "assign", route: "/about" }],
      });
    });
  });

  describe("when gf completes on an external link", () => {
    it("asks to open the URL", () => {
      const rows = [
        linkedRowOf([{ ch: "h", link: "https://example.com/", newTab: true }]),
      ];

      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("f"),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "open-new-tab", url: "https://example.com/" }],
      });
    });
  });

  describe("when gf completes on a mailto link", () => {
    it("asks to open the URL", () => {
      const rows = [
        linkedRowOf([
          { ch: "e", link: "mailto:info@elanmed.dev", newTab: true },
        ]),
      ];

      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("f"),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "open-new-tab", url: "mailto:info@elanmed.dev" }],
      });
    });
  });

  describe("when gf completes on a public file link", () => {
    it("asks to open it in a new tab and leaves the Cursor on the Cell", () => {
      const rows = [
        linkedRowOf([
          { ch: "i", link: "/blog/spiderman-2099.jpg", newTab: true },
        ]),
      ];

      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("f"),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "open-new-tab", url: "/blog/spiderman-2099.jpg" }],
      });
    });
  });

  describe("when gf completes on a cell with no link", () => {
    it("reports no link under cursor", () => {
      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("f"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({ message: "no link under cursor" }),
        effects: [],
      });
    });
  });

  describe("when f is pressed", () => {
    it("holds f as pending until its character arrives, then lands on the match (§12.2)", () => {
      const context = contextOf([rowOf("abcd")]);

      const waiting = dispatchOf(makeState({}), {
        type: "press",
        press: key("f"),
        repeat: false,
        context,
      });
      assert.deepEqual(waiting, {
        state: makeState({ pending: "f" }),
        effects: [],
      });

      const landed = dispatchOf(waiting.state, {
        type: "press",
        press: key("c"),
        repeat: false,
        context,
      });
      assert.deepEqual(landed, {
        state: makeState({
          mdCursor: cursor(0, 2),
          lastFind: lastFind("c", "find-forward"),
        }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 0 },
            to: { screenRow: 0, screenCol: 2 },
          },
          { type: "persist-cursor", mdCursor: cursor(0, 2) },
        ],
      });
    });
  });

  describe("when a find finds no match ahead", () => {
    it("leaves the cursor put and reports the quoted character (§12.2, §13.2)", () => {
      const context = contextOf([rowOf("abcd")]);

      assert.deepEqual(
        [key("z"), key(" ")].map((press) =>
          dispatchOf(makeState({ pending: "f", mdCursor: cursor(0, 1) }), {
            type: "press",
            press,
            repeat: false,
            context,
          }),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 1),
              message: 'no "z" on line',
              lastFind: lastFind("z", "find-forward"),
            }),
            effects: [],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 1),
              message: 'no " " on line',
              lastFind: lastFind(" ", "find-forward"),
            }),
            effects: [],
          },
        ],
      );
    });
  });

  describe("when a pending find's press is not one character", () => {
    it("cancels the find, leaving the cursor put with no message (§12.2)", () => {
      const context = contextOf([rowOf("abcd")]);

      assert.deepEqual(
        [key("ArrowDown"), key("Escape"), key("Enter"), ctrlKey("d")].map(
          (press) =>
            dispatchOf(makeState({ pending: "f", mdCursor: cursor(0, 1) }), {
              type: "press",
              press,
              repeat: false,
              context,
            }),
        ),
        [
          { state: makeState({ mdCursor: cursor(0, 1) }), effects: [] },
          { state: makeState({ mdCursor: cursor(0, 1) }), effects: [] },
          { state: makeState({ mdCursor: cursor(0, 1) }), effects: [] },
          { state: makeState({ mdCursor: cursor(0, 1) }), effects: [] },
        ],
      );
    });
  });

  describe("when a counted find fires", () => {
    it("lands on the count's match, or on the last match ahead (§12.2)", () => {
      const context = contextOf([rowOf("ab ac ad ae")], { cols: 12 });

      assert.deepEqual(
        ["2f", "9f"].map((pending) =>
          dispatchOf(makeState({ pending, mdCursor: cursor(0, 0) }), {
            type: "press",
            press: key("a"),
            repeat: false,
            context,
          }),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 6),
              lastFind: lastFind("a", "find-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 0 },
                to: { screenRow: 0, screenCol: 6 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 6) },
            ],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 9),
              lastFind: lastFind("a", "find-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 0 },
                to: { screenRow: 0, screenCol: 9 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 9) },
            ],
          },
        ],
      );
    });
  });

  describe("when a counted find has one match ahead", () => {
    it("lands on that match (§12.2)", () => {
      const result = dispatchOf(
        makeState({ pending: "2f", mdCursor: cursor(0, 0) }),
        {
          type: "press",
          press: key("a"),
          repeat: false,
          context: contextOf([rowOf("ab ac")], { cols: 10 }),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 3),
          lastFind: lastFind("a", "find-forward"),
        }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 0 },
            to: { screenRow: 0, screenCol: 3 },
          },
          { type: "persist-cursor", mdCursor: cursor(0, 3) },
        ],
      });
    });
  });

  describe("when t's character arrives", () => {
    it("lands just before the next match (§12.2)", () => {
      const result = dispatchOf(makeState({ pending: "t" }), {
        type: "press",
        press: key("c"),
        repeat: false,
        context: contextOf([rowOf("ab ac ad")], { cols: 10 }),
      });

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 3),
          lastFind: lastFind("c", "find-till-forward"),
        }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 0 },
            to: { screenRow: 0, screenCol: 3 },
          },
          { type: "persist-cursor", mdCursor: cursor(0, 3) },
        ],
      });
    });
  });

  describe("when a backward find lands", () => {
    it("lands F on the previous match and T just after it (§12.2)", () => {
      const context = contextOf([rowOf("abcd")], { cols: 4 });

      assert.deepEqual(
        [
          { pending: "F", press: key("b") },
          { pending: "T", press: key("b") },
        ].map(({ pending, press }) =>
          dispatchOf(makeState({ pending, mdCursor: cursor(0, 3) }), {
            type: "press",
            press,
            repeat: false,
            context,
          }),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 1),
              lastFind: lastFind("b", "find-backward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 3 },
                to: { screenRow: 0, screenCol: 1 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 1) },
            ],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 2),
              lastFind: lastFind("b", "find-till-backward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 3 },
                to: { screenRow: 0, screenCol: 2 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 2) },
            ],
          },
        ],
      );
    });
  });

  describe("when a backward find finds no match before the Cursor", () => {
    it("leaves the cursor put and quotes the character (§12.2, §13.2)", () => {
      const context = contextOf([rowOf("abcd")]);

      assert.deepEqual(
        [
          { pending: "F", press: key("z") },
          { pending: "T", press: key(" ") },
        ].map(({ pending, press }) =>
          dispatchOf(makeState({ pending, mdCursor: cursor(0, 0) }), {
            type: "press",
            press,
            repeat: false,
            context,
          }),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 0),
              message: 'no "z" on line',
              lastFind: lastFind("z", "find-backward"),
            }),
            effects: [],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 0),
              message: 'no " " on line',
              lastFind: lastFind(" ", "find-till-backward"),
            }),
            effects: [],
          },
        ],
      );
    });
  });

  describe("when a counted backward find fires", () => {
    it("lands on the count's match backward, or on the last match reached (§12.2)", () => {
      const context = contextOf([rowOf("ab ac ad ae")], { cols: 12 });

      assert.deepEqual(
        ["2F", "9F"].map((pending) =>
          dispatchOf(makeState({ pending, mdCursor: cursor(0, 9) }), {
            type: "press",
            press: key("a"),
            repeat: false,
            context,
          }),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 3),
              lastFind: lastFind("a", "find-backward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 9 },
                to: { screenRow: 0, screenCol: 3 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 3) },
            ],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 0),
              lastFind: lastFind("a", "find-backward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 9 },
                to: { screenRow: 0, screenCol: 0 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 0) },
            ],
          },
        ],
      );
    });
  });

  describe("when ; repeats the last find", () => {
    it("lands on the next match in the same direction, keeping find-or-till (§12.2)", () => {
      const context = contextOf([rowOf("ab ac ad ae")], { cols: 12 });

      assert.deepEqual(
        (["find-forward", "find-till-forward"] as const).map((motion) =>
          dispatchOf(
            makeState({
              mdCursor: cursor(0, 0),
              lastFind: lastFind("a", motion),
            }),
            { type: "press", press: key(";"), repeat: false, context },
          ),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 3),
              lastFind: lastFind("a", "find-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 0 },
                to: { screenRow: 0, screenCol: 3 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 3) },
            ],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 2),
              lastFind: lastFind("a", "find-till-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 0 },
                to: { screenRow: 0, screenCol: 2 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 2) },
            ],
          },
        ],
      );
    });
  });

  describe("when ; repeats a till find", () => {
    it("lands before the next match, past the one it landed short of (§12.2)", () => {
      const result = dispatchOf(
        makeState({
          mdCursor: cursor(0, 2),
          lastFind: lastFind("a", "find-till-forward"),
        }),
        {
          type: "press",
          press: key(";"),
          repeat: false,
          context: contextOf([rowOf("ab ac ad ae")], { cols: 12 }),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 5),
          lastFind: lastFind("a", "find-till-forward"),
        }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 2 },
            to: { screenRow: 0, screenCol: 5 },
          },
          { type: "persist-cursor", mdCursor: cursor(0, 5) },
        ],
      });
    });
  });

  describe("when a till repeat has no match beyond the one it landed short of", () => {
    it("leaves the cursor put and quotes the character (§12.2, §13.2)", () => {
      const result = dispatchOf(
        makeState({
          mdCursor: cursor(0, 2),
          lastFind: lastFind("a", "find-till-forward"),
        }),
        {
          type: "press",
          press: key(";"),
          repeat: false,
          context: contextOf([rowOf("ab ac")], { cols: 10 }),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 2),
          message: 'no "a" on line',
          lastFind: lastFind("a", "find-till-forward"),
        }),
        effects: [],
      });
    });
  });

  describe("when , repeats the last find in the opposite direction", () => {
    it("lands fo then , as Fo, and to then , as To (§12.2)", () => {
      const context = contextOf([rowOf("ab ac ad ae")], { cols: 12 });

      assert.deepEqual(
        (["find-forward", "find-till-forward"] as const).map((motion) =>
          dispatchOf(
            makeState({
              mdCursor: cursor(0, 6),
              lastFind: lastFind("a", motion),
            }),
            { type: "press", press: key(","), repeat: false, context },
          ),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 3),
              lastFind: lastFind("a", "find-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 6 },
                to: { screenRow: 0, screenCol: 3 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 3) },
            ],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 4),
              lastFind: lastFind("a", "find-till-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 6 },
                to: { screenRow: 0, screenCol: 4 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 4) },
            ],
          },
        ],
      );
    });
  });

  describe("when ; or , is pressed before any find", () => {
    it("leaves the cursor put and reports no previous find (§12.2, §13.2)", () => {
      const context = contextOf([rowOf("abcd")]);

      assert.deepEqual(
        [key(";"), key(",")].map((press) =>
          dispatchOf(makeState({ mdCursor: cursor(0, 1) }), {
            type: "press",
            press,
            repeat: false,
            context,
          }),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 1),
              message: "no previous find",
            }),
            effects: [],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 1),
              message: "no previous find",
            }),
            effects: [],
          },
        ],
      );
    });
  });

  describe("when a counted ; fires", () => {
    it("lands on the count's match, or on the last match reached (§12.2)", () => {
      const context = contextOf([rowOf("ab ac ad ae")], { cols: 12 });

      assert.deepEqual(
        ["3", "9"].map((count) =>
          dispatchOf(
            makeState({
              pending: count,
              mdCursor: cursor(0, 0),
              lastFind: lastFind("a", "find-forward"),
            }),
            { type: "press", press: key(";"), repeat: false, context },
          ),
        ),
        [
          {
            state: makeState({
              mdCursor: cursor(0, 9),
              lastFind: lastFind("a", "find-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 0 },
                to: { screenRow: 0, screenCol: 9 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 9) },
            ],
          },
          {
            state: makeState({
              mdCursor: cursor(0, 9),
              lastFind: lastFind("a", "find-forward"),
            }),
            effects: [
              {
                type: "glide-cursor",
                from: { screenRow: 0, screenCol: 0 },
                to: { screenRow: 0, screenCol: 9 },
              },
              { type: "persist-cursor", mdCursor: cursor(0, 9) },
            ],
          },
        ],
      );
    });
  });

  describe("when ; finds no match ahead", () => {
    it("leaves the cursor put and quotes the last find's character (§12.2, §13.2)", () => {
      const result = dispatchOf(
        makeState({
          mdCursor: cursor(0, 1),
          lastFind: lastFind("z", "find-forward"),
        }),
        {
          type: "press",
          press: key(";"),
          repeat: false,
          context: contextOf([rowOf("abcd")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: cursor(0, 1),
          message: 'no "z" on line',
          lastFind: lastFind("z", "find-forward"),
        }),
        effects: [],
      });
    });
  });

  describe("when a find moves the cursor past the viewport", () => {
    it("asks to scroll the revealed row into view (§11.4, §12.2)", () => {
      const result = dispatchOf(
        makeState({ pending: "f", mdCursor: cursor(0, 0) }),
        {
          type: "press",
          press: key("n"),
          repeat: false,
          context: contextOf([rowOf("abcdefghijklmn")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: { mdRow: 0, mdCol: 13, desiredColumn: 1 },
          lastFind: lastFind("n", "find-forward"),
        }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 1 },
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 0 },
            to: { screenRow: 3, screenCol: 1 },
          },
          {
            type: "persist-cursor",
            mdCursor: { mdRow: 0, mdCol: 13, desiredColumn: 1 },
          },
        ],
      });
    });
  });

  describe("when a motion key is pressed", () => {
    it("moves the cursor, clears the message and asks to persist it", () => {
      const result = dispatchOf(
        makeState({ mdCursor: cursor(0, 1), message: "old" }),
        {
          type: "press",
          press: key("j"),
          repeat: false,
          context: contextOf([rowOf("abcd"), rowOf("efgh")]),
        },
      );

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(1, 1) }),
        effects: [
          {
            type: "glide-cursor",
            from: { screenRow: 0, screenCol: 1 },
            to: { screenRow: 1, screenCol: 1 },
          },
          { type: "persist-cursor", mdCursor: cursor(1, 1) },
        ],
      });
    });
  });

  describe("when a motion fires", () => {
    it("asks to glide the cursor paint from the cell it left to the destination", () => {
      const result = dispatchOf(makeState({ mdCursor: cursor(0, 1) }), {
        type: "press",
        press: key("j"),
        repeat: false,
        context: contextOf([rowOf("abcd"), rowOf("efgh")]),
      });

      assert.deepEqual(result.effects, [
        {
          type: "glide-cursor",
          from: { screenRow: 0, screenCol: 1 },
          to: { screenRow: 1, screenCol: 1 },
        },
        { type: "persist-cursor", mdCursor: cursor(1, 1) },
      ]);
    });

    it("asks for no glide when the motion lands where the cursor already sits", () => {
      const result = dispatchOf(makeState({ mdCursor: cursor(0, 0) }), {
        type: "press",
        press: key("k"),
        repeat: false,
        context: contextOf([rowOf("abcd"), rowOf("efgh")]),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 0) }),
        effects: [],
      });
    });
  });

  describe("when a motion moves the cursor past the viewport", () => {
    it("asks to scroll the revealed row into view", () => {
      const result = dispatchOf(makeState({ mdCursor: cursor(2, 0) }), {
        type: "press",
        press: key("j"),
        repeat: false,
        context: contextOf(rowsOf(5)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(3, 0) }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 1 },
          {
            type: "glide-cursor",
            from: { screenRow: 2, screenCol: 0 },
            to: { screenRow: 3, screenCol: 0 },
          },
          { type: "persist-cursor", mdCursor: cursor(3, 0) },
        ],
      });
    });
  });

  describe("when the scroll is mid-row", () => {
    it("snaps the scroll offset before the motion", () => {
      const result = dispatchOf(makeState({ mdCursor: cursor(3, 0) }), {
        type: "press",
        press: key("j"),
        repeat: false,
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(4, 0) }),
        effects: [
          { type: "snap-scroll", scrollTop: 20 },
          {
            type: "glide-cursor",
            from: { screenRow: 3, screenCol: 0 },
            to: { screenRow: 4, screenCol: 0 },
          },
          { type: "persist-cursor", mdCursor: cursor(4, 0) },
        ],
      });
    });
  });

  describe("when zt, zz or zb is pressed", () => {
    it("puts the cursor's ScreenRow at the viewport's top and leaves the cursor put", () => {
      const state = makeState({ mdCursor: cursor(2, 0), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("t"),
        repeat: false,
        context: contextOf(rowsOf(10)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [{ type: "scroll-to-row", topScreenRow: 2 }],
      });
    });

    it("puts the cursor's ScreenRow at the viewport's centre", () => {
      const state = makeState({ mdCursor: cursor(2, 0), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("z"),
        repeat: false,
        context: contextOf(rowsOf(10)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [{ type: "scroll-to-row", topScreenRow: 1 }],
      });
    });

    it("puts the cursor's ScreenRow at the viewport's bottom", () => {
      const state = makeState({ mdCursor: cursor(2, 0), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("b"),
        repeat: false,
        context: contextOf(rowsOf(10), { scrollTop: 20 }),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [{ type: "scroll-to-row", topScreenRow: 0 }],
      });
    });

    it("clamps the scroll at the Document's last scrollable ScreenRow", () => {
      const state = makeState({ mdCursor: cursor(8, 0), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("t"),
        repeat: false,
        context: contextOf(rowsOf(10), { scrollTop: 60 }),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(8, 0) }),
        effects: [{ type: "scroll-to-row", topScreenRow: 7 }],
      });
    });

    it("asks for no scroll when the screen row is already at that position", () => {
      const state = makeState({ mdCursor: cursor(2, 0), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("b"),
        repeat: false,
        context: contextOf(rowsOf(10)),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [],
      });
    });
  });

  describe("when z<CR>, z. or z- is pressed", () => {
    const rows = [
      rowOf("abcd"),
      rowOf("efgh"),
      rowOf("ijkl"),
      rowOf("mnop"),
      rowOf("qrst"),
      rowOf("uvwx"),
    ];

    it("scrolls to the top and lands on the Row's first non-blank, resetting the desired column", () => {
      const state = makeState({ mdCursor: cursor(2, 2), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("Enter"),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 2 },
          {
            type: "glide-cursor",
            from: { screenRow: 2, screenCol: 2 },
            to: { screenRow: 2, screenCol: 0 },
          },
          {
            type: "persist-cursor",
            mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
          },
        ],
      });
    });

    it("scrolls to the middle and lands on the Row's first non-blank", () => {
      const state = makeState({ mdCursor: cursor(2, 2), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("."),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 1 },
          {
            type: "glide-cursor",
            from: { screenRow: 2, screenCol: 2 },
            to: { screenRow: 2, screenCol: 0 },
          },
          {
            type: "persist-cursor",
            mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
          },
        ],
      });
    });

    it("scrolls to the bottom and lands on the Row's first non-blank", () => {
      const state = makeState({ mdCursor: cursor(2, 2), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("-"),
        repeat: false,
        context: contextOf(rows, { scrollTop: 20 }),
      });

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        }),
        effects: [
          { type: "scroll-to-row", topScreenRow: 0 },
          {
            type: "glide-cursor",
            from: { screenRow: 2, screenCol: 2 },
            to: { screenRow: 2, screenCol: 0 },
          },
          {
            type: "persist-cursor",
            mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
          },
        ],
      });
    });

    it("adds no reveal scroll when the land leaves the cursor where it already sits", () => {
      const state = makeState({ mdCursor: cursor(2, 0), pending: "z" });

      const result = dispatchOf(state, {
        type: "press",
        press: key("Enter"),
        repeat: false,
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [{ type: "scroll-to-row", topScreenRow: 2 }],
      });
    });
  });

  describe("when the theme key is pressed", () => {
    it("asks to toggle the theme", () => {
      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("t"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [{ type: "toggle-theme" }],
      });
    });
  });

  describe("when gt repeats", () => {
    it("does not toggle the theme again", () => {
      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("t"),
        repeat: true,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, { state: makeState({}), effects: [] });
    });
  });

  describe("when an action key repeats", () => {
    it("does not act on the repeat", () => {
      const result = dispatchOf(makeState({ pending: "g" }), {
        type: "press",
        press: key("f"),
        repeat: true,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, { state: makeState({}), effects: [] });
    });
  });

  describe("when the scroll settles", () => {
    it("snaps the offset and clamps the cursor into view", () => {
      const result = dispatchOf(makeState({ mdCursor: cursor(0, 0) }), {
        type: "scroll-settled",
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(2, 0) }),
        effects: [
          { type: "snap-scroll", scrollTop: 20 },
          { type: "persist-top", top: { mdRow: 2, mdCol: 0 } },
          { type: "persist-cursor", mdCursor: cursor(2, 0) },
        ],
      });
    });

    it("returns the same state when nothing changes and still persists the top ScreenRow", () => {
      const state = makeState({ mdCursor: cursor(3, 0) });

      const result = dispatchOf(state, {
        type: "scroll-settled",
        context: contextOf(rowsOf(5), { scrollTop: 20 }),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, [
        { type: "persist-top", top: { mdRow: 2, mdCol: 0 } },
      ]);
    });

    it("persists the top ScreenRow by the top ScreenRow's MdRow and MdCol when an MdRow wrapped (§10.2, §12.1)", () => {
      // cols 4:
      // "abcdefgh"
      // "ijkl    "
      const result = dispatchOf(makeState({ mdCursor: cursor(1, 0) }), {
        type: "scroll-settled",
        context: contextOf([rowOf("abcdefgh"), rowOf("ijkl")], {
          scrollTop: 10,
        }),
      });

      assert.deepEqual(result.effects, [
        { type: "persist-top", top: { mdRow: 0, mdCol: 4 } },
      ]);
    });
  });

  describe("when the layout reflows", () => {
    it("keeps the cursor's logical position and re-anchors the desired column to its new screen column (§10.5)", () => {
      const result = dispatchOf(makeState({ mdCursor: cursor(0, 5) }), {
        type: "reflow",
        // cols 4:
        // "ab "
        // "cd"
        context: contextOf([rowOf("ab cd")], { cols: 4 }),
      });

      assert.deepEqual(result, {
        state: makeState({
          mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 2 },
        }),
        effects: [
          {
            type: "persist-cursor",
            mdCursor: { mdRow: 0, mdCol: 5, desiredColumn: 2 },
          },
        ],
      });
    });

    it("reveals the cursor's new screen row when the reflow leaves it below the viewport (§10.5)", () => {
      const state = makeState({ mdCursor: cursor(4, 0) });

      const result = dispatchOf(state, {
        type: "reflow",
        // cols 4, viewport rows 0–2: "g" lands on row 4
        context: contextOf(rowsOf(6), { scrollTop: 0 }),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, [
        { type: "scroll-to-row", topScreenRow: 2 },
      ]);
    });

    it("anchors nothing when the document has no ScreenRows (§10.5)", () => {
      const state = makeState({ mdCursor: cursor(0, 0) });

      const result = dispatchOf(state, {
        type: "reflow",
        context: contextOf([]),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, []);
    });

    it("snaps a mid-Row offset before it reveals the cursor's new screen row (§10.5, §11.3)", () => {
      const state = makeState({ mdCursor: cursor(5, 0) });

      const result = dispatchOf(state, {
        type: "reflow",
        // cols 4, rows 0-2 at the snapped offset 20: "f" lands on row 5
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, [
        { type: "snap-scroll", scrollTop: 20 },
        { type: "scroll-to-row", topScreenRow: 3 },
      ]);
    });

    it("leaves the cursor alone when its new screen column is the desired column (§10.5)", () => {
      const state = makeState({ mdCursor: cursor(1, 0) });

      const result = dispatchOf(state, {
        type: "reflow",
        context: contextOf(rowsOf(6), { scrollTop: 0 }),
      });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, []);
    });
  });

  describe("when a click lands on a cell", () => {
    it("moves the cursor there, clears pending and drops the pointer", () => {
      const state = makeState({
        mdCursor: cursor(0, 0),
        pointerDown: { x: 55, y: 5 },
        pending: "g",
      });

      const result = dispatchOf(state, {
        type: "click",
        point: { x: 55, y: 5 },
        context: contextOf([rowOf("abcd"), rowOf("efgh")]),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 1) }),
        effects: [{ type: "persist-cursor", mdCursor: cursor(0, 1) }],
      });
    });

    it("clamps a click on filler to the row's last cell", () => {
      const result = dispatchOf(makeState({ pointerDown: { x: 75, y: 0 } }), {
        type: "click",
        point: { x: 75, y: 0 },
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
      });
    });

    it("ignores a click that drags past the threshold", () => {
      const state = makeState({ pointerDown: { x: 0, y: 0 } });

      const result = dispatchOf(state, {
        type: "click",
        point: { x: 5, y: 0 },
        context: contextOf([rowOf("abcd"), rowOf("efgh")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [],
      });
    });

    it("follows the link under the clicked cell", () => {
      const rows = [
        linkedRowOf([
          { ch: "[", link: "/about" },
          { ch: "a", link: "/about" },
        ]),
      ];

      const result = dispatchOf(makeState({ pointerDown: { x: 55, y: 0 } }), {
        type: "click",
        point: { x: 55, y: 0 },
        context: contextOf(rows),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(0, 1) }),
        effects: [
          { type: "assign", route: "/about" },
          { type: "persist-cursor", mdCursor: cursor(0, 1) },
        ],
      });
    });

    it("only settles when the click is outside the grid", () => {
      const result = dispatchOf(makeState({ pointerDown: { x: 85, y: 0 } }), {
        type: "click",
        point: { x: 85, y: 0 },
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, {
        state: makeState({}),
        effects: [],
      });
    });

    describe("when the pointer is coarse", () => {
      it("leaves the cursor alone and follows a link under the clicked cell", () => {
        const rows = [
          linkedRowOf([
            { ch: "[", link: "/about" },
            { ch: "a", link: "/about" },
          ]),
        ];

        const result = dispatchOf(
          makeState({ mdCursor: null, pointerDown: { x: 55, y: 0 } }),
          {
            type: "click",
            point: { x: 55, y: 0 },
            context: contextOf(rows),
          },
        );

        assert.deepEqual(result, {
          state: makeState({ mdCursor: null }),
          effects: [{ type: "assign", route: "/about" }],
        });
      });

      it("leaves the cursor alone on a click outside the grid", () => {
        const result = dispatchOf(
          makeState({ mdCursor: null, pointerDown: { x: 85, y: 0 } }),
          {
            type: "click",
            point: { x: 85, y: 0 },
            context: contextOf([rowOf("abcd")]),
          },
        );

        assert.deepEqual(result, {
          state: makeState({ mdCursor: null }),
          effects: [],
        });
      });
    });
  });

  describe("when a scroll settles with no cursor", () => {
    it("leaves the state alone and still snaps the scroll", () => {
      const state = makeState({ mdCursor: null });

      const result = dispatchOf(state, {
        type: "scroll-settled",
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.deepEqual(result, {
        state,
        effects: [{ type: "snap-scroll", scrollTop: 20 }],
      });
    });
  });

  describe("when a reflow happens with no cursor", () => {
    it("leaves the state alone, does not reveal a cursor and still snaps the scroll", () => {
      const state = makeState({ mdCursor: null });

      const result = dispatchOf(state, {
        type: "reflow",
        context: contextOf(rowsOf(6), { scrollTop: 15 }),
      });

      assert.deepEqual(result, {
        state,
        effects: [{ type: "snap-scroll", scrollTop: 20 }],
      });
    });
  });

  describe("when the pointer becomes coarse", () => {
    it("drops the cursor, clearing the pending keys, message and pointer", () => {
      const state = makeState({
        mdCursor: cursor(1, 2),
        pointerDown: { x: 5, y: 5 },
        pending: "g",
        message: "no link under cursor",
      });

      const result = dispatchOf(state, { type: "cursor-mode", mdCursor: null });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: null }),
        effects: [],
      });
    });

    it("leaves a clean state alone", () => {
      const state = makeState({ mdCursor: null });

      const result = dispatchOf(state, { type: "cursor-mode", mdCursor: null });

      assert.equal(result.state, state);
      assert.deepEqual(result.effects, []);
    });
  });

  describe("when the pointer becomes fine", () => {
    it("restores the cursor without persisting it", () => {
      const state = makeState({ mdCursor: null });

      const result = dispatchOf(state, {
        type: "cursor-mode",
        mdCursor: cursor(1, 2),
      });

      assert.deepEqual(result, {
        state: makeState({ mdCursor: cursor(1, 2) }),
        effects: [],
      });
    });
  });

  describe("when a key is pressed with no cursor", () => {
    it("leaves the state alone and reports no effects", () => {
      const state = makeState({ mdCursor: null });

      const result = dispatchOf(state, {
        type: "press",
        press: key("j"),
        repeat: false,
        context: contextOf([rowOf("abcd")]),
      });

      assert.deepEqual(result, { state, effects: [] });
    });
  });
});

describe("#interruptsGlide", () => {
  const context = contextOf([rowOf("abcd")]);

  describe("when a press, a click, a reflow or a cursor-mode change lands", () => {
    it("ends the glide", () => {
      const actions: GridAction[] = [
        { type: "press", press: key("j"), repeat: false, context },
        { type: "click", point: { x: 0, y: 0 }, context },
        { type: "reflow", context },
        { type: "cursor-mode", mdCursor: cursor(0, 0) },
      ];

      assert.deepEqual(actions.map(interruptsGlide), [true, true, true, true]);
    });
  });

  describe("when a pointer down or a scroll settling lands", () => {
    it("leaves the glide alone", () => {
      const actions: GridAction[] = [
        { type: "pointer-down", point: { x: 0, y: 0 } },
        { type: "scroll-settled", context },
      ];

      assert.deepEqual(actions.map(interruptsGlide), [false, false]);
    });
  });
});

describe("#selectPressHandled", () => {
  it("is true for a bound motion and action key", () => {
    assert.deepEqual(
      [
        selectPressHandled(makeState({}), key("j")),
        selectPressHandled(makeState({ pending: "g" }), key("t")),
        selectPressHandled(makeState({}), key(";")),
      ],
      [true, true, true],
    );
  });

  it("is false for a modifier, a prefix, a digit and an unbound key", () => {
    const state = makeState({});

    assert.deepEqual(
      [
        selectPressHandled(state, key("Shift")),
        selectPressHandled(state, key("g")),
        selectPressHandled(state, key("f")),
        selectPressHandled(state, key("3")),
        selectPressHandled(state, key("x")),
        selectPressHandled(state, key("?")),
        selectPressHandled(state, key("Escape")),
      ],
      [false, false, false, false, false, false, false],
    );
  });

  it("is true for a pending find's argument, including one that cancels it (§12.2)", () => {
    const state = makeState({ pending: "f" });

    assert.deepEqual(
      [
        selectPressHandled(state, key("x")),
        selectPressHandled(state, key("ArrowDown")),
      ],
      [true, true],
    );
  });

  it("is false with no cursor", () => {
    const state = makeState({ mdCursor: null });

    assert.equal(selectPressHandled(state, key("j")), false);
  });
});

describe("#selectStatusText", () => {
  it("shows the message when there is one", () => {
    const state = makeState({ message: "unknown key: x" });

    assert.equal(
      selectStatusText(state, {
        route: "/about",
        widths: statusWidths([rowOf("abcd")]),
        cols: 80,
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
        cols: 80,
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
        cols: 80,
      }),
      "/   1:1   NORMAL",
    );
  });

  it("shows only the route with no cursor", () => {
    const state = makeState({ mdCursor: null });

    assert.equal(
      selectStatusText(state, {
        route: "/about",
        widths: statusWidths([rowOf("a"), rowOf("abcde")]),
        cols: 80,
      }),
      "/about",
    );
  });

  it("leaves the route whole when the width is not yet measured", () => {
    const state = makeState({ mdCursor: cursor(1, 4) });

    assert.equal(
      selectStatusText(state, {
        route: "/content/blog/long-post",
        widths: statusWidths([rowOf("abcd")]),
        cols: null,
      }),
      "/content/blog/long-post  2:5  NORMAL",
    );
  });

  it("leaves the route whole when it fills the row exactly", () => {
    const state = makeState({ mdCursor: cursor(1, 4) });

    assert.equal(
      selectStatusText(state, {
        route: "/content/blog/lo",
        widths: statusWidths([rowOf("abcd")]),
        cols: 30,
      }),
      "/content/blog/lo  2:5  NORMAL",
    );
  });

  describe("when the row would overflow", () => {
    it("trims the end of the route behind an ellipsis", () => {
      const state = makeState({ mdCursor: cursor(1, 4) });

      assert.equal(
        selectStatusText(state, {
          route: "/content/blog/long-post",
          widths: statusWidths([rowOf("abcd")]),
          cols: 30,
        }),
        "/content/blog/lo…  2:5  NORMAL",
      );
    });

    it("reserves room for the pending keys", () => {
      const state = makeState({ mdCursor: cursor(1, 4), pending: "3g" });

      assert.equal(
        selectStatusText(state, {
          route: "/content/blog/long-post",
          widths: statusWidths([rowOf("abcd")]),
          cols: 30,
        }),
        "/content/blog/…  2:5  NORMAL",
      );
    });

    it("shows only an ellipsis when a single cell is left for the route", () => {
      const state = makeState({ mdCursor: cursor(1, 4) });

      assert.equal(
        selectStatusText(state, {
          route: "/content/blog/long-post",
          widths: statusWidths([rowOf("abcd")]),
          cols: 14,
        }),
        "…  2:5  NORMAL",
      );
    });

    it("drops the route when the rest of the row fills the width", () => {
      const state = makeState({ mdCursor: cursor(1, 4) });

      assert.equal(
        selectStatusText(state, {
          route: "/content/blog/long-post",
          widths: statusWidths([rowOf("abcd")]),
          cols: 13,
        }),
        "  2:5  NORMAL",
      );
    });

    it("trims the route to the width with no cursor", () => {
      const state = makeState({ mdCursor: null });

      assert.equal(
        selectStatusText(state, {
          route: "/content/blog/long-post",
          widths: statusWidths([rowOf("abcd")]),
          cols: 10,
        }),
        "/content/…",
      );
    });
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
