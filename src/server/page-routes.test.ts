import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  buildPageRoutes,
  makePageMatcher,
  markdownUrlFor,
} from "#src/server/page-routes.ts";
import {
  DIST_DIR,
  MARKDOWN_DIR,
  PAGES_DIR,
  SCREEN_READER_DIR,
} from "#src/server/paths.ts";
import {
  StubResponse,
  makeContext,
  setupTestContext,
  testFs,
  testMarkdown,
  testPage,
  testScreenReaderDocument,
  testShell,
} from "#src/server/test-helpers.ts";

describe("#markdownUrlFor", () => {
  it("maps index.json to the root markdown url", () => {
    assert.equal(markdownUrlFor("index.json"), "/markdown/index.md");
  });

  it("maps a nested page to its mirrored markdown url", () => {
    assert.equal(markdownUrlFor("blog/post.json"), "/markdown/blog/post.md");
  });

  it("maps a source .md path to the same markdown url as its page artifact", () => {
    assert.equal(markdownUrlFor("blog/post.md"), "/markdown/blog/post.md");
  });
});

describe("#makePageMatcher", () => {
  it("serves the shell with the page filled in (§9)", async () => {
    const res = new StubResponse();
    const matcher = makePageMatcher("index.json", {
      page: testPage,
      shell: testShell,
      markdown: Buffer.from(testMarkdown),
      screenReaderDocument: testScreenReaderDocument,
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
      screenReaderDocument: testScreenReaderDocument,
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
      screenReaderDocument: testScreenReaderDocument,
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
      screenReaderDocument: testScreenReaderDocument,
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
    testFs._files.set(
      join(SCREEN_READER_DIR, "index.html"),
      testScreenReaderDocument,
    );
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("builds a matcher for the page artifact it finds", () => {
    const matchers = buildPageRoutes();

    assert.equal(matchers.length, 1);
    assert.notEqual(matchers[0]?.pattern.exec("/", "http://localhost"), null);
  });

  it("fills the shell with the markdown url from the .md artifact path (§9)", async () => {
    const res = new StubResponse();

    await buildPageRoutes()[0]?.handle(
      makeContext(res, { file: "index.json" }),
    );

    const body = res.body;
    assert.ok(body !== undefined);
    assert.match(body, new RegExp("url=/markdown/index\\.md"));
  });

  it("fills the shell with the screen-reader document artifact", async () => {
    const res = new StubResponse();

    await buildPageRoutes()[0]?.handle(
      makeContext(res, { file: "index.json" }),
    );

    const body = res.body;
    assert.ok(body !== undefined);
    assert.match(
      body,
      new RegExp(
        '<main class="screen-reader-document"><h1>Personal site</h1></main>',
      ),
    );
  });

  it("serves the raw markdown copy beside the page artifact (§8.3)", async () => {
    const res = new StubResponse();

    await buildPageRoutes()[0]?.handle(
      makeContext(res, { file: "index.json", accept: "text/markdown" }),
    );

    assert.equal(res.body, testMarkdown);
  });
});
