import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keyLabel, resolveKey } from "#src/client/keys.ts";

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
});
