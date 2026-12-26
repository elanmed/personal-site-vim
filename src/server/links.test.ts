import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkTarget } from "#src/server/links.ts";

describe("#linkTarget", () => {
  it("rewrites a sibling relative .md destination to its route (§14.2)", () => {
    assert.equal(linkTarget("about.md", "index.md"), "/about");
  });

  it("rewrites a parent-relative .md destination to its route (§14.2)", () => {
    assert.equal(linkTarget("../blog/post.md", "notes/deep.md"), "/blog/post");
  });

  it("rewrites a nested index.md destination to its directory route (§14.2)", () => {
    assert.equal(linkTarget("blog/index.md", "index.md"), "/blog");
  });

  it("keeps an http(s) destination verbatim (§14.2)", () => {
    assert.deepEqual(
      [
        linkTarget("https://example.com/page", "index.md"),
        linkTarget("http://example.com", "index.md"),
      ],
      ["https://example.com/page", "http://example.com"],
    );
  });

  it("gives an anchor-only link no target (§14.2)", () => {
    assert.equal(linkTarget("#section", "index.md"), undefined);
  });

  it("gives a destination that leaves content/ no target (§14.2)", () => {
    assert.equal(linkTarget("../about.md", "index.md"), undefined);
  });

  it("gives a destination outside relative .md files no target (§14.2)", () => {
    assert.equal(linkTarget("notes.txt", "index.md"), undefined);
    assert.equal(linkTarget("/about.md", "index.md"), undefined);
  });
});
