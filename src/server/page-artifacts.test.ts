import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  markdownUrlFor,
  readPageArtifacts,
  routeFor,
  routeTableFor,
  writePageArtifact,
} from "#src/server/page-artifacts.ts";
import {
  MARKDOWN_DIR,
  PAGES_DIR,
  SCREEN_READER_DIR,
} from "#src/server/paths.ts";
import {
  setupTestContext,
  testFs,
  testMarkdown,
  testPage,
  testScreenReaderDocument,
  writtenFile,
  writtenPage,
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

  it("maps a source .md path to the same route as its page artifact", () => {
    assert.equal(routeFor("blog/index.md"), "/blog");
    assert.equal(routeFor("blog/post.md"), "/blog/post");
  });
});

describe("#markdownUrlFor", () => {
  it("maps the homepage to the root markdown url", () => {
    assert.equal(markdownUrlFor("index.json"), "/markdown/index.md");
  });

  it("maps a nested page to its mirrored markdown url", () => {
    assert.equal(markdownUrlFor("blog/index.json"), "/markdown/blog/index.md");
  });

  it("maps a blog post to its mirrored markdown url", () => {
    assert.equal(markdownUrlFor("blog/post.json"), "/markdown/blog/post.md");
  });

  it("maps a source .md path to the same markdown url as its page artifact", () => {
    assert.equal(markdownUrlFor("blog/post.md"), "/markdown/blog/post.md");
  });
});

describe("#routeTableFor", () => {
  it("returns the route of every path when no two paths share one", () => {
    assert.deepEqual(
      routeTableFor(["index.md", "about.md", "blog/index.md", "blog/post.md"]),
      new Set(["/", "/about", "/blog", "/blog/post"]),
    );
  });

  it("fails naming both files when two paths map to one route", () => {
    assert.throws(
      () => routeTableFor(["blog.md", "blog/index.md"]),
      new RegExp("duplicate route /blog: blog\\.md and blog/index\\.md"),
    );
  });
});

describe("#writePageArtifact", () => {
  beforeEach(() => {
    setupTestContext();
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("writes the page artifact, the markdown copy and the screen-reader document, creating nested directories", () => {
    writePageArtifact({
      relPath: "blog/post.md",
      page: testPage,
      markdown: Buffer.from(testMarkdown),
      screenReaderDocument: testScreenReaderDocument,
    });

    assert.deepEqual(writtenPage(join(PAGES_DIR, "blog/post.json")), testPage);
    assert.equal(
      writtenFile(join(MARKDOWN_DIR, "blog/post.md")),
      `${testMarkdown}\n`,
    );
    assert.equal(
      writtenFile(join(SCREEN_READER_DIR, "blog/post.html")),
      testScreenReaderDocument,
    );
  });
});

describe("#readPageArtifacts", () => {
  beforeEach(() => {
    setupTestContext();
    testFs._dirs.add(PAGES_DIR);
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

  it("reads the page artifact, its markdown copy and its screen-reader document", () => {
    assert.deepEqual(readPageArtifacts(), [
      {
        relPath: "index.md",
        page: testPage,
        markdown: Buffer.from(testMarkdown),
        screenReaderDocument: testScreenReaderDocument,
      },
    ]);
  });

  it("fails naming the file when an artifact is not a .json file", () => {
    testFs._files.set(join(PAGES_DIR, "notes.txt"), "hi");

    assert.throws(
      () => readPageArtifacts(),
      new RegExp("only \\.json files are allowed, found notes\\.txt"),
    );
  });

  it("fails naming the file when an artifact fails the page schema", () => {
    testFs._files.set(
      join(PAGES_DIR, "index.json"),
      JSON.stringify({
        title: "Personal site",
        description: "A site",
        lines: [[{ ch: "ab", group: "nope" }]],
      }),
    );

    assert.throws(
      () => readPageArtifacts(),
      new RegExp(
        "dist/pages/index\\.json: invalid page: lines\\.0\\.0\\.ch: Too big: expected string to have exactly 1 characters, lines\\.0\\.0\\.group: Invalid option: expected one of",
      ),
    );
  });

  it("fails naming both files when two artifacts map to one route", () => {
    testFs._files.set(
      join(PAGES_DIR, "blog/index.json"),
      JSON.stringify(testPage),
    );
    testFs._files.set(join(PAGES_DIR, "blog.json"), JSON.stringify(testPage));
    testFs._files.set(join(MARKDOWN_DIR, "blog/index.md"), testMarkdown);
    testFs._files.set(join(MARKDOWN_DIR, "blog.md"), testMarkdown);
    testFs._files.set(
      join(SCREEN_READER_DIR, "blog/index.html"),
      testScreenReaderDocument,
    );
    testFs._files.set(
      join(SCREEN_READER_DIR, "blog.html"),
      testScreenReaderDocument,
    );

    assert.throws(
      () => readPageArtifacts(),
      new RegExp(
        "duplicate route /blog: (.*blog/index\\.json.*blog\\.json|.*blog\\.json.*blog/index\\.json)",
      ),
    );
  });
});
