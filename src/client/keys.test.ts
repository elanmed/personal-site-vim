import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  groupKeymap,
  isIgnoredPress,
  keyLabel,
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
  it("resolves a single-key motion", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "j" }), {
      kind: "motion",
      motion: "down",
    });
  });

  it("waits for the second g", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "g" }), {
      kind: "pending",
    });
  });

  it("resolves gg once the second g arrives", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "g" }), {
      kind: "motion",
      motion: "document-start",
    });
  });

  it("reads a key after a pending g as a fresh key", () => {
    assert.deepEqual(resolveKey({ pending: "g", label: "j" }), {
      kind: "motion",
      motion: "down",
    });
  });

  it("names an unmatched key in the message", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "5" }), {
      kind: "unmatched",
      message: "unknown key: 5",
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

  it("resolves the theme toggle key", () => {
    assert.deepEqual(resolveKey({ pending: "", label: "t" }), {
      kind: "action",
      action: "toggle-theme",
    });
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
      ["j", "^", "Ctrl-D", "gf", "t", "x", "g", "q"].map((label) =>
        resolveHelpKey(label),
      ),
      [null, null, null, null, null, null, null, null],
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
        ["app", "App", ["Esc", "t", "?"]],
        [
          "move",
          "Move",
          ["h/ArrowLeft", "j/ArrowDown", "k/ArrowUp", "l/ArrowRight"],
        ],
        ["word", "Word", ["w", "b", "e"]],
        ["line", "Line", ["0", "^", "$", "gg", "G"]],
        ["scroll", "Scroll", ["Ctrl-D", "Ctrl-U"]],
        ["links", "Links", ["gf"]],
      ],
    );
  });
});
