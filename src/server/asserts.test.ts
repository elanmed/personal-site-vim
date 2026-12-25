import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertAtBuildtime, assertAtRuntime } from "#src/server/asserts.ts";

describe("#assertAtBuildtime", () => {
  it("passes when the value is true", () => {
    assert.doesNotThrow(() => {
      assertAtBuildtime(true);
    });
  });

  it("throws when the value is false", () => {
    assert.throws(() => {
      assertAtBuildtime(false);
    });
  });
});

describe("#assertAtRuntime", () => {
  it("passes when the value is true", () => {
    assert.doesNotThrow(() => {
      assertAtRuntime(true);
    });
  });

  it("throws when the value is false", () => {
    assert.throws(() => {
      assertAtRuntime(false);
    });
  });
});
