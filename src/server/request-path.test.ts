import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveRequestPath } from "#src/server/request-path.ts";

describe("#resolveRequestPath", () => {
  it("returns the pathname of a plain route (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/about"), {
      kind: "pathname",
      pathname: "/about",
    });
  });

  it("ignores the query string (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/about?x=1"), {
      kind: "pathname",
      pathname: "/about",
    });
  });

  it("leaves the root path alone (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/"), {
      kind: "pathname",
      pathname: "/",
    });
  });

  it("redirects a trailing slash to the slashless form (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/about/"), {
      kind: "redirect",
      location: "/about",
    });
  });

  it("drops the query string on the redirect (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/blog/post/?q=1"), {
      kind: "redirect",
      location: "/blog/post",
    });
  });

  it("percent-decodes the pathname (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/a%20b"), {
      kind: "pathname",
      pathname: "/a b",
    });
  });

  it("reports a malformed percent escape as invalid (§8.1)", () => {
    assert.deepEqual(resolveRequestPath("/%zz"), { kind: "invalid" });
  });
});
