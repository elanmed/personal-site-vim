import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeFor } from "#src/page-routes.ts";

describe("#routeFor", () => {
  it("maps index.json to the root route", () => {
    assert.equal(routeFor("index.json"), "/");
  });

  it("maps a nested index.json to its directory", () => {
    assert.equal(routeFor("blog/index.json"), "/blog");
  });

  it("maps a nested page to its path", () => {
    assert.equal(routeFor("blog/post.json"), "/blog/post");
  });
});
