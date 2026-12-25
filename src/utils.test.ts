import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isExisty, isNullish, tryCatch, tryCatchAsync } from "#src/utils.ts";

describe("#tryCatch", () => {
  it("returns ok with the value when the callback returns", () => {
    assert.deepEqual(
      tryCatch(() => "value"),
      { ok: true, value: "value" },
    );
  });

  it("returns not ok with the error when the callback throws", () => {
    const error = new Error("boom");

    assert.deepEqual(
      tryCatch(() => {
        throw error;
      }),
      { ok: false, error },
    );
  });
});

describe("#tryCatchAsync", () => {
  it("returns ok with the resolved value when the promise resolves", async () => {
    assert.deepEqual(await tryCatchAsync(Promise.resolve(2)), {
      ok: true,
      value: 2,
    });
  });

  it("returns not ok with the rejection reason when the promise rejects", async () => {
    const error = new Error("boom");

    assert.deepEqual(await tryCatchAsync(Promise.reject(error)), {
      ok: false,
      error,
    });
  });
});

describe("#isNullish", () => {
  it("returns true when the value is null or undefined", () => {
    assert.equal(isNullish(null), true);
    assert.equal(isNullish(undefined), true);
  });

  it("returns false when the value is anything else", () => {
    assert.equal(isNullish(0), false);
    assert.equal(isNullish(""), false);
    assert.equal(isNullish(false), false);
    assert.equal(isNullish({}), false);
  });
});

describe("#isExisty", () => {
  it("returns false when the value is null or undefined", () => {
    assert.equal(isExisty(null), false);
    assert.equal(isExisty(undefined), false);
  });

  it("returns true when the value is anything else", () => {
    assert.equal(isExisty(0), true);
    assert.equal(isExisty(""), true);
    assert.equal(isExisty(false), true);
    assert.equal(isExisty({}), true);
  });
});
