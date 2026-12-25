import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { makePageMatcher, markdownUrlFor, routeFor } from "#src/page-routes.ts";
import { StubResponse, makeContext } from "#src/test-helpers.ts";
import type { Page } from "#src/types.ts";

const shell = `<!doctype html>
<html lang="en">
  <head>
    <!--page-title-->
    <!--page-head-->
  </head>
  <body>
    <!--page-body-->
  </body>
</html>
`;

const page: Page = {
  title: "Personal site",
  description: "A site",
  lines: [[{ ch: "#", group: "text" }]],
};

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

describe("#markdownUrlFor", () => {
  it("maps index.json to the root markdown url", () => {
    assert.equal(markdownUrlFor("index.json"), "/markdown/index.md");
  });

  it("maps a nested page to its mirrored markdown url", () => {
    assert.equal(markdownUrlFor("blog/post.json"), "/markdown/blog/post.md");
  });
});

describe("#makePageMatcher", () => {
  it("serves the shell with the page filled in", async () => {
    const res = new StubResponse();
    const matcher = makePageMatcher("index.json", { page, shell });

    await matcher.handle(makeContext(res, { file: "index.json" }));

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    const body = res.body;
    assert.ok(body !== undefined);
    assert.match(body, new RegExp("<title>Personal site</title>"));
    assert.match(body, new RegExp("url=/markdown/index\\.md"));
  });

  it("matches its route", () => {
    const matcher = makePageMatcher("blog/post.json", { page, shell });

    assert.notEqual(
      matcher.pattern.exec("/blog/post", "http://localhost"),
      null,
    );
    assert.equal(matcher.pattern.exec("/other", "http://localhost"), null);
  });
});
