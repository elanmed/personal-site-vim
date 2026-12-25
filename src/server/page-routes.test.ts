import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  buildPageRoutes,
  makePageMatcher,
  markdownUrlFor,
  routeFor,
} from "#src/server/page-routes.ts";
import { DIST_DIR, MARKDOWN_DIR, PAGES_DIR } from "#src/server/paths.ts";
import {
  StubResponse,
  makeContext,
  setupTestContext,
  testFs,
  testMarkdown,
  testPage,
  testShell,
} from "#src/server/test-helpers.ts";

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
  it("serves the shell with the page filled in (§9)", async () => {
    const res = new StubResponse();
    const matcher = makePageMatcher("index.json", {
      page: testPage,
      shell: testShell,
      markdown: Buffer.from(testMarkdown),
    });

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

  it("serves the untouched markdown to a client that asks for it (§8.3)", async () => {
    const res = new StubResponse();
    const matcher = makePageMatcher("index.json", {
      page: testPage,
      shell: testShell,
      markdown: Buffer.from(testMarkdown),
    });

    await matcher.handle(
      makeContext(res, { file: "index.json", accept: "text/markdown" }),
    );

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, testMarkdown);
  });

  it("serves the shell to a client that asks for markdown with q=0 (§8.3)", async () => {
    const res = new StubResponse();
    const matcher = makePageMatcher("index.json", {
      page: testPage,
      shell: testShell,
      markdown: Buffer.from(testMarkdown),
    });

    await matcher.handle(
      makeContext(res, { file: "index.json", accept: "text/markdown;q=0" }),
    );

    assert.deepEqual(res.headers, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
  });

  it("matches its route (§8.1)", () => {
    const matcher = makePageMatcher("blog/post.json", {
      page: testPage,
      shell: testShell,
      markdown: Buffer.from(testMarkdown),
    });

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
    testFs._files.set(join(DIST_DIR, "index.html"), testShell);
    testFs._files.set(join(PAGES_DIR, "index.json"), JSON.stringify(testPage));
    testFs._files.set(join(MARKDOWN_DIR, "index.md"), testMarkdown);
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("builds a matcher for the page artifact it finds", () => {
    const matchers = buildPageRoutes();

    assert.equal(matchers.length, 1);
    assert.notEqual(matchers[0]?.pattern.exec("/", "http://localhost"), null);
  });

  it("serves the raw markdown copy beside the page artifact (§8.3)", async () => {
    const res = new StubResponse();

    await buildPageRoutes()[0]?.handle(
      makeContext(res, { file: "index.json", accept: "text/markdown" }),
    );

    assert.equal(res.body, testMarkdown);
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
      JSON.stringify({
        title: "Personal site",
        description: "A site",
        lines: [[{ ch: "ab", group: "nope" }]],
      }),
    );

    assert.throws(
      () => buildPageRoutes(),
      new RegExp(
        "dist/pages/index\\.json: invalid page: lines\\.0\\.0\\.ch: Too big: expected string to have exactly 1 characters, lines\\.0\\.0\\.group: Invalid option: expected one of",
      ),
    );
  });

  it("throws naming both files when two artifacts map to one route", () => {
    testFs._files.set(
      join(PAGES_DIR, "blog/index.json"),
      JSON.stringify(testPage),
    );
    testFs._files.set(join(PAGES_DIR, "blog.json"), JSON.stringify(testPage));
    testFs._files.set(join(MARKDOWN_DIR, "blog/index.md"), testMarkdown);
    testFs._files.set(join(MARKDOWN_DIR, "blog.md"), testMarkdown);

    assert.throws(
      () => buildPageRoutes(),
      new RegExp(
        "duplicate route /blog: (.*blog/index\\.json.*blog\\.json|.*blog\\.json.*blog/index\\.json)",
      ),
    );
  });
});
