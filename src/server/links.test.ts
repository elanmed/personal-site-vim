import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkTarget } from "#src/server/links.ts";
import { testLinkContext } from "#src/server/test-helpers.ts";

const CONTEXT = testLinkContext("index.md");

describe("#linkTarget", () => {
  it("rewrites a sibling relative .md destination to its route, same tab (§14.2, §14.3)", () => {
    assert.deepEqual(linkTarget("about.md", CONTEXT), {
      href: "/about",
      newTab: false,
    });
  });

  it("rewrites a parent-relative .md destination to its route (§14.2)", () => {
    assert.deepEqual(
      linkTarget("../blog/post.md", testLinkContext("notes/deep.md")),
      { href: "/blog/post", newTab: false },
    );
  });

  it("rewrites a nested index.md destination to its directory route (§14.2)", () => {
    assert.deepEqual(linkTarget("blog/index.md", CONTEXT), {
      href: "/blog",
      newTab: false,
    });
  });

  it("keeps a mailto destination verbatim, a new tab (§14.2, §14.3)", () => {
    assert.deepEqual(linkTarget("mailto:info@elanmed.dev", CONTEXT), {
      href: "mailto:info@elanmed.dev",
      newTab: true,
    });
  });

  it("keeps an http(s) destination verbatim, a new tab (§14.2, §14.3)", () => {
    assert.deepEqual(
      [
        linkTarget("https://example.com/page", CONTEXT),
        linkTarget("http://example.com", CONTEXT),
      ],
      [
        { href: "https://example.com/page", newTab: true },
        { href: "http://example.com", newTab: true },
      ],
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
      [
        { href: "/blog", newTab: false },
        { href: "/blog", newTab: false },
        { href: "/", newTab: false },
      ],
    );
  });

  it("keeps a root-absolute destination naming a copied file verbatim, a new tab (§14.2, §14.3)", () => {
    assert.deepEqual(linkTarget("/blog/spiderman-2099.jpg", CONTEXT), {
      href: "/blog/spiderman-2099.jpg",
      newTab: true,
    });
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
