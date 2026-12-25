import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acceptsMarkdown } from "#src/server/accept.ts";

describe("#acceptsMarkdown", () => {
  it("returns false when there is no Accept header", () => {
    assert.equal(acceptsMarkdown(undefined), false);
  });

  it("returns false when the header is empty", () => {
    assert.equal(acceptsMarkdown(""), false);
  });

  it("returns false when the header lists only html", () => {
    assert.equal(acceptsMarkdown("text/html"), false);
  });

  it("returns false when the header lists only wildcards", () => {
    assert.equal(acceptsMarkdown("*/*"), false);
    assert.equal(acceptsMarkdown("text/*"), false);
  });

  it("returns true when the header lists text/markdown", () => {
    assert.equal(acceptsMarkdown("text/markdown"), true);
  });

  it("returns true when text/markdown is one of several types", () => {
    assert.equal(acceptsMarkdown("text/html, text/markdown;q=0.9"), true);
  });

  it("returns true when text/markdown has q above zero", () => {
    assert.equal(acceptsMarkdown("text/markdown;q=0.5"), true);
  });

  it("returns true when the type is upper case", () => {
    assert.equal(acceptsMarkdown("TEXT/MARKDOWN"), true);
  });

  it("returns true when the type carries other params", () => {
    assert.equal(acceptsMarkdown("text/markdown; charset=utf-8"), true);
  });

  it("returns false when text/markdown has q=0", () => {
    assert.equal(acceptsMarkdown("text/markdown;q=0"), false);
    assert.equal(acceptsMarkdown("text/markdown;q=0.0"), false);
  });
});
