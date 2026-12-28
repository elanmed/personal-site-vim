import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { buildContent } from "#src/server/content-build.ts";
import { CONTENT_DIR, MARKDOWN_DIR, PAGES_DIR } from "#src/server/paths.ts";
import {
  setupTestContext,
  testFs,
  writtenFile,
  writtenPage,
} from "#src/server/test-helpers.ts";

const INDEX = [
  "---",
  "title: Personal site",
  "description: A site",
  "---",
  "# Hi",
  "",
  "body",
  "",
].join("\n");

describe("#buildContent", () => {
  beforeEach(() => {
    setupTestContext();
    testFs._dirs.add(CONTENT_DIR);
    testFs._files.set(join(CONTENT_DIR, "index.md"), INDEX);
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("writes the page artifact with highlighted lines and the raw markdown copy", () => {
    buildContent();

    assert.deepEqual(writtenPage(join(PAGES_DIR, "index.json")), {
      title: "Personal site",
      description: "A site",
      lines: [
        [
          { ch: "#", group: "punctuation.special" },
          { ch: " ", group: "text" },
          { ch: "H", group: "markup.heading.1" },
          { ch: "i", group: "markup.heading.1" },
        ],
        [],
        [
          { ch: "b", group: "text" },
          { ch: "o", group: "text" },
          { ch: "d", group: "text" },
          { ch: "y", group: "text" },
        ],
      ],
    });
    assert.equal(writtenFile(join(MARKDOWN_DIR, "index.md")), INDEX);
  });

  it("stamps a resolved link target on every char of the link span (§14.1)", () => {
    testFs._files.set(join(CONTENT_DIR, "about.md"), INDEX);
    testFs._dirs.add(join(CONTENT_DIR, "blog"));
    testFs._files.set(
      join(CONTENT_DIR, "blog/post.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        "[about](../about.md)",
        "",
      ].join("\n"),
    );

    buildContent();

    const page = writtenPage(join(PAGES_DIR, "blog/post.json"));
    assert.deepEqual(page.lines, [
      [
        { ch: "[", group: "punctuation.delimiter", link: "/about" },
        { ch: "a", group: "markup.link.label", link: "/about" },
        { ch: "b", group: "markup.link.label", link: "/about" },
        { ch: "o", group: "markup.link.label", link: "/about" },
        { ch: "u", group: "markup.link.label", link: "/about" },
        { ch: "t", group: "markup.link.label", link: "/about" },
        { ch: "]", group: "punctuation.delimiter", link: "/about" },
        { ch: "(", group: "punctuation.delimiter", link: "/about" },
        { ch: ".", group: "markup.link.url", link: "/about" },
        { ch: ".", group: "markup.link.url", link: "/about" },
        { ch: "/", group: "markup.link.url", link: "/about" },
        { ch: "a", group: "markup.link.url", link: "/about" },
        { ch: "b", group: "markup.link.url", link: "/about" },
        { ch: "o", group: "markup.link.url", link: "/about" },
        { ch: "u", group: "markup.link.url", link: "/about" },
        { ch: "t", group: "markup.link.url", link: "/about" },
        { ch: ".", group: "markup.link.url", link: "/about" },
        { ch: "m", group: "markup.link.url", link: "/about" },
        { ch: "d", group: "markup.link.url", link: "/about" },
        { ch: ")", group: "punctuation.delimiter", link: "/about" },
      ],
    ]);
  });

  it("fails naming the file and the target when an internal link does not resolve (§14.4)", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        "see [gone](missing.md)",
        "",
      ].join("\n"),
    );

    assert.throws(
      () => buildContent(),
      new RegExp(
        "index\\.md: unknown link target /missing \\(from missing\\.md\\)",
      ),
    );
  });

  it("fails naming the file and the target when a root-absolute link does not resolve (§14.4)", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        "see [gone](/missing)",
        "",
      ].join("\n"),
    );

    assert.throws(() => buildContent(), {
      message: "index.md: unknown link target /missing",
    });
  });

  it("mirrors a nested directory and maps its index.md to the directory route", () => {
    testFs._dirs.add(join(CONTENT_DIR, "blog"));
    testFs._files.set(join(CONTENT_DIR, "blog/index.md"), INDEX);

    buildContent();

    assert.equal(
      writtenPage(join(PAGES_DIR, "blog/index.json")).title,
      "Personal site",
    );
    assert.equal(writtenFile(join(MARKDOWN_DIR, "blog/index.md")), INDEX);
  });

  it("fails naming the file when the source contains a tab", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      INDEX.replace("# Hi", "#\tHi"),
    );

    assert.throws(
      () => buildContent(),
      new RegExp("index\\.md: source contains a tab on line 5"),
    );
  });

  it("fails naming the file when frontmatter has no title", () => {
    testFs._files.set(
      join(CONTENT_DIR, "about.md"),
      ["---", "description: A site", "---", "body"].join("\n"),
    );

    assert.throws(
      () => buildContent(),
      new RegExp(
        "about\\.md: invalid frontmatter: title: Invalid input: expected string, received undefined",
      ),
    );
  });

  it("fails naming the file when a content file is not markdown", () => {
    testFs._files.set(join(CONTENT_DIR, "notes.txt"), "hi");

    assert.throws(
      () => buildContent(),
      new RegExp("only \\.md files are allowed, found notes\\.txt"),
    );
  });

  it("fails naming the file when a path segment has an uppercase letter", () => {
    testFs._files.set(join(CONTENT_DIR, "About.md"), INDEX);

    assert.throws(
      () => buildContent(),
      new RegExp("routes must be lowercase, found About\\.md"),
    );
  });

  it("fails naming both files when two content files map to one route", () => {
    testFs._files.set(join(CONTENT_DIR, "blog.md"), INDEX);
    testFs._dirs.add(join(CONTENT_DIR, "blog"));
    testFs._files.set(join(CONTENT_DIR, "blog/index.md"), INDEX);

    assert.throws(
      () => buildContent(),
      new RegExp(
        "duplicate route /blog: (.*blog/index\\.md.*blog\\.md|.*blog\\.md.*blog/index\\.md)",
      ),
    );
  });
});
