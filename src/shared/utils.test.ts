import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isExisty,
  isExternalUrl,
  isNullish,
  stripPathExtension,
  toJsonPath,
  toMdPath,
  tryCatch,
  tryCatchAsync,
} from "#src/shared/utils.ts";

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

describe("#toJsonPath", () => {
  it("swaps a .md extension for .json", () => {
    assert.equal(toJsonPath("blog/post.md"), "blog/post.json");
  });

  it("leaves a path that is already .json alone", () => {
    assert.equal(toJsonPath("blog/post.json"), "blog/post.json");
  });

  it("adds .json when there is no extension", () => {
    assert.equal(toJsonPath("blog/post"), "blog/post.json");
  });
});

describe("#toMdPath", () => {
  it("swaps a .json extension for .md", () => {
    assert.equal(toMdPath("blog/post.json"), "blog/post.md");
  });

  it("leaves a path that is already .md alone", () => {
    assert.equal(toMdPath("blog/post.md"), "blog/post.md");
  });

  it("adds .md when there is no extension", () => {
    assert.equal(toMdPath("blog/post"), "blog/post.md");
  });
});

describe("#stripPathExtension", () => {
  it("drops a .md extension", () => {
    assert.equal(stripPathExtension("blog/post.md"), "blog/post");
  });

  it("drops a .json extension", () => {
    assert.equal(stripPathExtension("blog/post.json"), "blog/post");
  });

  it("leaves a path with another extension alone", () => {
    assert.equal(stripPathExtension("blog/post.txt"), "blog/post.txt");
  });
});

describe("#isExternalUrl", () => {
  it("is true for an http, https or mailto destination", () => {
    assert.equal(isExternalUrl("http://example.com"), true);
    assert.equal(isExternalUrl("https://example.com/page"), true);
    assert.equal(isExternalUrl("mailto:a@example.com"), true);
  });

  it("is false for a route or another scheme", () => {
    assert.equal(isExternalUrl("/about"), false);
    assert.equal(isExternalUrl("about.md"), false);
    assert.equal(isExternalUrl("#section"), false);
  });
});
