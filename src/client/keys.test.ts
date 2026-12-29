import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  groupKeymap,
  isIgnoredPress,
  keyLabel,
  pendingFindMotion,
  resolveHelpKey,
  resolveKey,
} from "#src/client/keys.ts";

describe("#keyLabel", () => {
  it("names a printable key by its character", () => {
    assert.equal(
      keyLabel({ key: "j", ctrlKey: false, metaKey: false, altKey: false }),
      "j",
    );
  });

  it("names a ctrl chord with a hyphenated uppercase letter", () => {
    assert.equal(
      keyLabel({ key: "d", ctrlKey: true, metaKey: false, altKey: false }),
      "Ctrl-D",
    );
  });

  it("names a symbol with shift held by the symbol itself", () => {
    assert.equal(
      keyLabel({ key: "^", ctrlKey: false, metaKey: false, altKey: false }),
      "^",
    );
  });

  it("names the space key Space", () => {
    assert.equal(
      keyLabel({ key: " ", ctrlKey: false, metaKey: false, altKey: false }),
      "Space",
    );
  });

  it("names the Escape key Esc", () => {
    assert.equal(
      keyLabel({
        key: "Escape",
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      }),
      "Esc",
    );
  });
});

describe("#isIgnoredPress", () => {
  it("ignores a bare modifier key", () => {
    assert.deepEqual(
      ["Shift", "Alt", "CapsLock", "Fn"].map((key) =>
        isIgnoredPress({
          key,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
        }),
      ),
      [true, true, true, true],
    );
  });

  it("ignores a browser chord held with Meta or Alt", () => {
    assert.deepEqual(
      [
        { key: "c", ctrlKey: false, metaKey: true, altKey: false },
        { key: "x", ctrlKey: false, metaKey: false, altKey: true },
      ].map(isIgnoredPress),
      [true, true],
    );
  });

  it("keeps a Ctrl chord and a plain key", () => {
    assert.deepEqual(
      [
        { key: "d", ctrlKey: true, metaKey: false, altKey: false },
        { key: "j", ctrlKey: false, metaKey: false, altKey: false },
      ].map(isIgnoredPress),
      [false, false],
    );
  });
});

describe("#resolveKey", () => {
  it("resolves a single-key motion with count 1", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "j" }), {
      kind: "motion",
      motion: "down",
      count: 1,
    });
  });

  it("waits for the second g, holding the pending sequence", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "g" }), {
      kind: "pending",
      pending: "g",
    });
  });

  it("resolves gg once the second g arrives", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "g" }), {
      kind: "motion",
      motion: "document-start",
      count: 1,
    });
  });

  it("reads a key after a pending g as a fresh key when it forms no binding", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "h" }), {
      kind: "motion",
      motion: "left",
      count: 1,
    });
  });

  it("names an unmatched key in the message", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "x" }), {
      kind: "unmatched",
      message: "unknown key: x",
    });
  });

  it("names an unmatched ctrl chord in the message", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "Ctrl-X" }), {
      kind: "unmatched",
      message: "unknown key: Ctrl-X",
    });
  });

  it("resolves an app action", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "?" }), {
      kind: "action",
      action: "toggle-help",
    });
  });

  it("resolves the theme toggle key after a pending g", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "t" }), {
      kind: "action",
      action: "toggle-theme",
    });
  });

  it("waits for a find's character argument, holding the sequence as pending (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: "f" },
        { pending: "", label: "t" },
        { pending: "", label: "F" },
        { pending: "", label: "T" },
        { pending: "3", label: "f" },
        { pending: "3", label: "F" },
      ].map(resolveKey),
      [
        { kind: "pending", pending: "f" },
        { kind: "pending", pending: "t" },
        { kind: "pending", pending: "F" },
        { kind: "pending", pending: "T" },
        { kind: "pending", pending: "3f" },
        { kind: "pending", pending: "3F" },
      ],
    );
  });

  it("resolves a find with the pressed character, motion and count (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "f", label: "x" },
        { pending: "t", label: "x" },
        { pending: "F", label: "x" },
        { pending: "T", label: "x" },
        { pending: "3f", label: "x" },
        { pending: "2F", label: "x" },
        { pending: "f", label: " " },
        { pending: "f", label: "Space" },
        { pending: "f", label: "f" },
        { pending: "f", label: "g" },
        { pending: "f", label: "3" },
      ].map(resolveKey),
      [
        { kind: "find", motion: "find-forward", char: "x", count: 1 },
        { kind: "find", motion: "find-till-forward", char: "x", count: 1 },
        { kind: "find", motion: "find-backward", char: "x", count: 1 },
        { kind: "find", motion: "find-till-backward", char: "x", count: 1 },
        { kind: "find", motion: "find-forward", char: "x", count: 3 },
        { kind: "find", motion: "find-backward", char: "x", count: 2 },
        { kind: "find", motion: "find-forward", char: " ", count: 1 },
        { kind: "find", motion: "find-forward", char: " ", count: 1 },
        { kind: "find", motion: "find-forward", char: "f", count: 1 },
        { kind: "find", motion: "find-forward", char: "g", count: 1 },
        { kind: "find", motion: "find-forward", char: "3", count: 1 },
      ],
    );
  });

  it("cancels a pending find whose argument is not one character (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "f", label: "Ctrl-D" },
        { pending: "3t", label: "ArrowDown" },
        { pending: "F", label: "Ctrl-D" },
        { pending: "T", label: "ArrowDown" },
        { pending: "f", label: "Enter" },
        { pending: "f", label: "Esc" },
      ].map(resolveKey),
      [
        { kind: "cancelled" },
        { kind: "cancelled" },
        { kind: "cancelled" },
        { kind: "cancelled" },
        { kind: "cancelled" },
        { kind: "cancelled" },
      ],
    );
  });

  it("resolves ; and , to a find repeat, keeping the count (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: ";" },
        { pending: "", label: "," },
        { pending: "3", label: ";" },
        { pending: "2", label: "," },
      ].map(resolveKey),
      [
        { kind: "repeat-find", reverse: false, count: 1 },
        { kind: "repeat-find", reverse: true, count: 1 },
        { kind: "repeat-find", reverse: false, count: 3 },
        { kind: "repeat-find", reverse: true, count: 2 },
      ],
    );
  });

  it("resolves a close key from the app group", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "Esc" }), {
      kind: "action",
      action: "close-help",
    });
  });

  it("resolves a link action after a pending g", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "f" }), {
      kind: "action",
      action: "follow-link",
    });
  });

  it("reads a key after a pending g as a fresh key when it forms no binding", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "?" }), {
      kind: "action",
      action: "toggle-help",
    });
  });

  it("accumulates a digit into the pending sequence", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "3" }), {
      kind: "pending",
      pending: "3",
    });
  });

  it("accumulates a second digit into a multi-digit count", () => {
    assert.deepEqual(resolveKey({ pending: "3", label: "0" }), {
      kind: "pending",
      pending: "30",
    });
  });

  it("reads 0 with no count as the line-start motion", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "0" }), {
      kind: "motion",
      motion: "line-start",
      count: 1,
    });
  });

  it("repeats a counted motion", () => {
    assert.deepEqual(
      [
        { pending: "3", label: "j" },
        { pending: "3", label: "ArrowDown" },
        { pending: "3", label: "w" },
        { pending: "2", label: "Ctrl-D" },
        { pending: "2", label: "Ctrl-F" },
        { pending: "2", label: "Ctrl-B" },
        { pending: "2", label: "}" },
        { pending: "2", label: "{" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "down", count: 3 },
        { kind: "motion", motion: "down", count: 3 },
        { kind: "motion", motion: "word-forward", count: 3 },
        { kind: "motion", motion: "half-page-down", count: 2 },
        { kind: "motion", motion: "page-down", count: 2 },
        { kind: "motion", motion: "page-up", count: 2 },
        { kind: "motion", motion: "paragraph-forward", count: 2 },
        { kind: "motion", motion: "paragraph-back", count: 2 },
      ],
    );
  });

  it("resolves { and } to the paragraph motions (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: "}" },
        { pending: "", label: "{" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "paragraph-forward", count: 1 },
        { kind: "motion", motion: "paragraph-back", count: 1 },
      ],
    );
  });

  it("resolves ( and ) to the sentence motions (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: ")" },
        { pending: "", label: "(" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "sentence-forward", count: 1 },
        { kind: "motion", motion: "sentence-back", count: 1 },
      ],
    );
  });

  it("repeats ( and ) with a count", () => {
    assert.deepEqual(
      [
        { pending: "2", label: ")" },
        { pending: "3", label: "(" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "sentence-forward", count: 2 },
        { kind: "motion", motion: "sentence-back", count: 3 },
      ],
    );
  });

  it("resolves +, Enter and - to the MdRow motions (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: "+" },
        { pending: "", label: "Enter" },
        { pending: "", label: "-" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "row-forward", count: 1 },
        { kind: "motion", motion: "row-forward", count: 1 },
        { kind: "motion", motion: "row-back", count: 1 },
      ],
    );
  });

  it("repeats +, Enter and - with a count", () => {
    assert.deepEqual(
      [
        { pending: "2", label: "+" },
        { pending: "3", label: "Enter" },
        { pending: "4", label: "-" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "row-forward", count: 2 },
        { kind: "motion", motion: "row-forward", count: 3 },
        { kind: "motion", motion: "row-back", count: 4 },
      ],
    );
  });

  it("resolves g_ to the last non-blank of the MdRow, dropping a count", () => {
    assert.deepEqual(
      [
        { pending: "g", label: "_" },
        { pending: "3g", label: "_" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "row-last-non-blank", count: 1 },
        { kind: "motion", motion: "row-last-non-blank", count: 1 },
      ],
    );
  });

  it("resolves gj, gk, g0 and g$ as aliases of j, k, 0 and $ (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "g", label: "j" },
        { pending: "g", label: "k" },
        { pending: "g", label: "0" },
        { pending: "g", label: "$" },
        { pending: "2g", label: "j" },
        { pending: "3g", label: "0" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "down", count: 1 },
        { kind: "motion", motion: "up", count: 1 },
        { kind: "motion", motion: "line-start", count: 1 },
        { kind: "motion", motion: "line-end", count: 1 },
        { kind: "motion", motion: "down", count: 2 },
        { kind: "motion", motion: "line-start", count: 1 },
      ],
    );
  });

  it("resolves Ctrl-F and Ctrl-B to the page motions (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: "Ctrl-F" },
        { pending: "", label: "Ctrl-B" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "page-down", count: 1 },
        { kind: "motion", motion: "page-up", count: 1 },
      ],
    );
  });

  it("resolves H, M and L to the viewport motions (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: "H" },
        { pending: "", label: "M" },
        { pending: "", label: "L" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "viewport-top", count: 1 },
        { kind: "motion", motion: "viewport-middle", count: 1 },
        { kind: "motion", motion: "viewport-bottom", count: 1 },
      ],
    );
  });

  it("drops a count before H, M or L", () => {
    assert.deepEqual(
      [
        { pending: "3", label: "H" },
        { pending: "2", label: "M" },
        { pending: "9", label: "L" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "viewport-top", count: 1 },
        { kind: "motion", motion: "viewport-middle", count: 1 },
        { kind: "motion", motion: "viewport-bottom", count: 1 },
      ],
    );
  });

  it("reads E after a pending z as the WORD-end motion, not the start of z<CR>", () => {
    assert.deepEqual(resolveKey({ pending: "z", label: "E" }), {
      kind: "motion",
      motion: "WORD-end",
      count: 1,
    });
  });

  it("holds z as a pending sequence until the second key arrives", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "z" }), {
      kind: "pending",
      pending: "z",
    });
  });

  it("resolves zt, zz, zb, z<CR>, z. and z- to the scroll motions (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "z", label: "t" },
        { pending: "z", label: "z" },
        { pending: "z", label: "b" },
        { pending: "z", label: "Enter" },
        { pending: "z", label: "." },
        { pending: "z", label: "-" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "scroll-top", count: 1 },
        { kind: "motion", motion: "scroll-middle", count: 1 },
        { kind: "motion", motion: "scroll-bottom", count: 1 },
        { kind: "motion", motion: "scroll-top-land", count: 1 },
        { kind: "motion", motion: "scroll-middle-land", count: 1 },
        { kind: "motion", motion: "scroll-bottom-land", count: 1 },
      ],
    );
  });

  it("drops a count before the six scroll motions", () => {
    assert.deepEqual(
      [
        { pending: "3z", label: "t" },
        { pending: "3z", label: "z" },
        { pending: "3z", label: "b" },
        { pending: "2z", label: "Enter" },
        { pending: "2z", label: "." },
        { pending: "2z", label: "-" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "scroll-top", count: 1 },
        { kind: "motion", motion: "scroll-middle", count: 1 },
        { kind: "motion", motion: "scroll-bottom", count: 1 },
        { kind: "motion", motion: "scroll-top-land", count: 1 },
        { kind: "motion", motion: "scroll-middle-land", count: 1 },
        { kind: "motion", motion: "scroll-bottom-land", count: 1 },
      ],
    );
  });

  it("resolves Space and Backspace as page-down and page-up (§12.2)", () => {
    assert.deepEqual(
      [
        { pending: "", label: "Space" },
        { pending: "", label: "Backspace" },
        { pending: "2", label: "Space" },
        { pending: "3", label: "Backspace" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "page-down", count: 1 },
        { kind: "motion", motion: "page-up", count: 1 },
        { kind: "motion", motion: "page-down", count: 2 },
        { kind: "motion", motion: "page-up", count: 3 },
      ],
    );
  });

  it("holds a count before g in the pending sequence until the second g", () => {
    assert.deepEqual(resolveKey({ pending: "3", label: "g" }), {
      kind: "pending",
      pending: "3g",
    });
  });

  it("resolves ge to the word-end-back motion", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "e" }), {
      kind: "motion",
      motion: "word-end-back",
      count: 1,
    });
  });

  it("repeats ge with a count", () => {
    assert.deepEqual(resolveKey({ pending: "2g", label: "e" }), {
      kind: "motion",
      motion: "word-end-back",
      count: 2,
    });
  });

  it("resolves W, B, E and gE to the WORD motions", () => {
    assert.deepEqual(
      [
        { pending: "", label: "W" },
        { pending: "", label: "B" },
        { pending: "", label: "E" },
        { pending: "g", label: "E" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "WORD-forward", count: 1 },
        { kind: "motion", motion: "WORD-back", count: 1 },
        { kind: "motion", motion: "WORD-end", count: 1 },
        { kind: "motion", motion: "WORD-end-back", count: 1 },
      ],
    );
  });

  it("repeats W, B, E and gE with a count", () => {
    assert.deepEqual(
      [
        { pending: "3", label: "W" },
        { pending: "2", label: "B" },
        { pending: "2", label: "E" },
        { pending: "2g", label: "E" },
      ].map(resolveKey),
      [
        { kind: "motion", motion: "WORD-forward", count: 3 },
        { kind: "motion", motion: "WORD-back", count: 2 },
        { kind: "motion", motion: "WORD-end", count: 2 },
        { kind: "motion", motion: "WORD-end-back", count: 2 },
      ],
    );
  });

  it("addresses an MdRow with count gg", () => {
    assert.deepEqual(resolveKey({ pending: "5g", label: "g" }), {
      kind: "motion",
      motion: "line-address",
      count: 5,
    });
  });

  it("addresses an MdRow with count G", () => {
    assert.deepEqual(resolveKey({ pending: "5", label: "G" }), {
      kind: "motion",
      motion: "line-address",
      count: 5,
    });
  });

  it("keeps 0 inside a count and drops the count on ^ and $", () => {
    assert.deepEqual(
      [
        { pending: "30", label: "0" },
        { pending: "3", label: "^" },
        { pending: "30", label: "$" },
      ].map(resolveKey),
      [
        { kind: "pending", pending: "300" },
        { kind: "motion", motion: "line-first-non-blank", count: 1 },
        { kind: "motion", motion: "line-end", count: 1 },
      ],
    );
  });

  it("drops a stray count and runs the binding", () => {
    assert.deepEqual(
      [
        { pending: "3", label: "?" },
        { pending: "3g", label: "t" },
        { pending: "3g", label: "f" },
      ].map(resolveKey),
      [
        { kind: "action", action: "toggle-help" },
        { kind: "action", action: "toggle-theme" },
        { kind: "action", action: "follow-link" },
      ],
    );
  });

  it("names only the key when an unmatched key follows a count", () => {
    assert.deepEqual(resolveKey({ pending: "3", label: "x" }), {
      kind: "unmatched",
      message: "unknown key: x",
    });
  });

  it("drops a stray count before a key that forms no binding", () => {
    assert.deepEqual(resolveKey({ pending: "3g", label: "H" }), {
      kind: "motion",
      motion: "viewport-top",
      count: 1,
    });
  });

  it("does not treat the help-only count row as a prefix", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "[" }), {
      kind: "unmatched",
      message: "unknown key: [",
    });
  });
});

describe("#pendingFindMotion", () => {
  it("names the find a pending key sequence is waiting for a target on", () => {
    assert.deepEqual(["f", "t", "F", "T", "3f", "2T"].map(pendingFindMotion), [
      "find-forward",
      "find-till-forward",
      "find-backward",
      "find-till-backward",
      "find-forward",
      "find-till-backward",
    ]);
  });

  it("returns null for a count alone or a sequence that is not awaiting a find target", () => {
    assert.deepEqual(["", "3", "g", "3g", "gf", "fa"].map(pendingFindMotion), [
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("#resolveHelpKey", () => {
  it("resolves Esc as closing the help dialog", () => {
    assert.equal(resolveHelpKey("Esc"), "close-help");
  });

  it("resolves ? as toggling the help dialog", () => {
    assert.equal(resolveHelpKey("?"), "toggle-help");
  });

  it("ignores motions, other app actions and unmatched keys", () => {
    assert.deepEqual(
      ["j", "^", "Ctrl-D", "gf", "t", ";", ",", "{", "}", "x", "g", "q"].map(
        (label) => resolveHelpKey(label),
      ),
      [null, null, null, null, null, null, null, null, null, null, null, null],
    );
  });
});

describe("#groupKeymap", () => {
  it("groups every binding under its group in the canonical order", () => {
    assert.deepEqual(
      groupKeymap().map((section) => [
        section.group,
        section.heading,
        section.entries.map((entry) => entry.keys.join("/")),
      ]),
      [
        ["app", "App", ["Esc", "gt", "?"]],
        [
          "move",
          "Move",
          [
            "h/ArrowLeft",
            "j/gj/ArrowDown",
            "k/gk/ArrowUp",
            "l/ArrowRight",
            "{",
            "}",
            "(",
            ")",
            "+/Enter",
            "-",
            "H",
            "M",
            "L",
          ],
        ],
        ["word", "Word", ["w", "b", "e", "ge", "W", "B", "E", "gE"]],
        ["line", "Line", ["0/g0", "^", "$/g$", "gg", "G", "g_", "[count]"]],
        [
          "scroll",
          "Scroll",
          [
            "Ctrl-D",
            "Ctrl-U",
            "Ctrl-F/Space",
            "Ctrl-B/Backspace",
            "zt",
            "zz",
            "zb",
            "z<CR>",
            "z.",
            "z-",
          ],
        ],
        ["links", "Links", ["gf"]],
        ["find", "Find", ["f", "t", "F", "T", ";", ","]],
      ],
    );
  });

  it("ends the Line group with the count rule row", () => {
    const line = groupKeymap().find((section) => section.group === "line");

    assert.deepEqual(line?.entries.at(-1), {
      keys: ["[count]"],
      action: null,
      description: "repeat a motion; [count]gg and [count]G go to line [count]",
      group: "line",
    });
  });
});
