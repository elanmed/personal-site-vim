import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkTarget } from "#src/server/links.ts";
import { testLinkContext } from "#src/server/test-helpers.ts";

const CONTEXT = testLinkContext("index.md");

describe("#linkTarget", () => {
  it("rewrites a sibling relative .md destination to its route (§14.2)", () => {
    assert.equal(linkTarget("about.md", CONTEXT), "/about");
  });

  it("rewrites a parent-relative .md destination to its route (§14.2)", () => {
    assert.equal(
      linkTarget("../blog/post.md", testLinkContext("notes/deep.md")),
      "/blog/post",
    );
  });

  it("rewrites a nested index.md destination to its directory route (§14.2)", () => {
    assert.equal(linkTarget("blog/index.md", CONTEXT), "/blog");
  });

  it("keeps a mailto destination verbatim (§14.2)", () => {
    assert.equal(
      linkTarget("mailto:info@elanmed.dev", CONTEXT),
      "mailto:info@elanmed.dev",
    );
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
  });

  it("resolves a root-absolute destination to its route from any directory (§14.2)", () => {
    assert.deepEqual(
      [
        linkTarget("/blog", CONTEXT),
        linkTarget("/blog", testLinkContext("notes/deep.md")),
        linkTarget(
          "/",
          testLinkContext("notes/deep.md", new Set(["/", "/resume", "/blog"])),
        ),
      ],
      ["/blog", "/blog", "/"],
    );
  });

  it("keeps a root-absolute destination naming a copied file verbatim (§14.2)", () => {
    assert.equal(
      linkTarget("/blog/spiderman-2099.jpg", CONTEXT),
      "/blog/spiderman-2099.jpg",
    );
  });

  it("throws naming the target when a root-absolute destination is no route and no copied file (§14.4)", () => {
    assert.throws(() => linkTarget("/x", CONTEXT), {
      message: "unknown link target /x",
    });
    assert.throws(() => linkTarget("/about.md", CONTEXT), {
      message: "unknown link target /about.md",
    });
    assert.throws(() => linkTarget("/blog/other.jpg", CONTEXT), {
      message: "unknown link target /blog/other.jpg",
    });
  });

  it("throws naming the target when the route is not in the route table (§14.4)", () => {
    assert.throws(() => linkTarget("missing.md", CONTEXT), {
      message: "unknown link target /missing (from missing.md)",
    });
  });
});
