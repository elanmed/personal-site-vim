import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  buildPageRoutes,
  makePageMatcher,
  markdownUrlFor,
  routeFor,
} from "#src/page-routes.ts";
import { DIST_DIR, PAGES_DIR } from "#src/paths.ts";
import {
  StubResponse,
  makeContext,
  setupTestContext,
  testFs,
} from "#src/test-helpers.ts";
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

describe("#buildPageRoutes", () => {
  beforeEach(() => {
    setupTestContext();
    testFs._dirs.add(PAGES_DIR);
    testFs._files.set(join(DIST_DIR, "index.html"), shell);
    testFs._files.set(join(PAGES_DIR, "index.json"), JSON.stringify(page));
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("builds a matcher for the page artifact it finds", () => {
    const matchers = buildPageRoutes();

    assert.equal(matchers.length, 1);
    assert.notEqual(matchers[0]?.pattern.exec("/", "http://localhost"), null);
  });

  it("throws naming the file when an artifact is not a .json file", () => {
    testFs._files.set(join(PAGES_DIR, "notes.txt"), "hi");

    assert.throws(
      () => buildPageRoutes(),
      new RegExp("only \\.json files are allowed, found notes\\.txt"),
    );
  });

  it("throws naming the file when an artifact fails the page schema", () => {
    testFs._files.set(
      join(PAGES_DIR, "index.json"),
      JSON.stringify({ ...page, lines: [[{ ch: "ab", group: "nope" }]] }),
    );

    assert.throws(
      () => buildPageRoutes(),
      new RegExp(
        "dist/pages/index\\.json: invalid page: lines\\.0\\.0\\.ch: Too big: expected string to have exactly 1 characters, lines\\.0\\.0\\.group: Invalid option: expected one of",
      ),
    );
  });

  it("throws naming both files when two artifacts map to one route", () => {
    testFs._files.set(join(PAGES_DIR, "blog/index.json"), JSON.stringify(page));
    testFs._files.set(join(PAGES_DIR, "blog.json"), JSON.stringify(page));

    assert.throws(
      () => buildPageRoutes(),
      new RegExp(
        "duplicate route /blog: (.*blog/index\\.json.*blog\\.json|.*blog\\.json.*blog/index\\.json)",
      ),
    );
  });
});
