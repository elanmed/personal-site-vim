import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkTarget } from "#src/server/links.ts";
import { testRoutes } from "#src/server/test-helpers.ts";

const CONTEXT = { relPath: "index.md", routeTable: testRoutes };

describe("#linkTarget", () => {
  it("rewrites a sibling relative .md destination to its route (§14.2)", () => {
    assert.equal(linkTarget("about.md", CONTEXT), "/about");
  });

  it("rewrites a parent-relative .md destination to its route (§14.2)", () => {
    assert.equal(
      linkTarget("../blog/post.md", {
        relPath: "notes/deep.md",
        routeTable: testRoutes,
      }),
      "/blog/post",
    );
  });

  it("rewrites a nested index.md destination to its directory route (§14.2)", () => {
    assert.equal(linkTarget("blog/index.md", CONTEXT), "/blog");
  });

  it("keeps an http(s) destination verbatim (§14.2)", () => {
    assert.deepEqual(
      [
        linkTarget("https://example.com/page", CONTEXT),
        linkTarget("http://example.com", CONTEXT),
      ],
      ["https://example.com/page", "http://example.com"],
    );
  });

  it("gives an anchor-only link no target (§14.2)", () => {
    assert.equal(linkTarget("#section", CONTEXT), undefined);
  });

  it("gives a destination that leaves content/ no target (§14.2)", () => {
    assert.equal(linkTarget("../about.md", CONTEXT), undefined);
  });

  it("gives a destination outside relative .md files no target (§14.2)", () => {
    assert.equal(linkTarget("notes.txt", CONTEXT), undefined);
    assert.equal(linkTarget("/about.md", CONTEXT), undefined);
  });

  it("throws naming the target when the route is not in the route table (§14.4)", () => {
    assert.throws(
      () => linkTarget("missing.md", CONTEXT),
      new RegExp("unknown link target /missing \\(from missing\\.md\\)"),
    );
  });
});
