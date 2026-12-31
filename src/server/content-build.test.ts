import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { buildContent } from "#src/server/content-build.ts";
import {
  CONTENT_DIR,
  MARKDOWN_DIR,
  PAGES_DIR,
  PUBLIC_DIR,
  SCREEN_READER_DIR,
} from "#src/server/paths.ts";
import {
  setupTestContext,
  testFs,
  writtenFile,
  writtenPage,
} from "#src/server/test-helpers.ts";
import type { MdRow } from "#src/shared/types.ts";

const HEADER = ["[elanmed.dev](/) · [blog](/blog)", "---", ""] as const;

function rowText(rows: MdRow[]): string[] {
  return rows.map((row) => row.map((cell) => cell.ch).join(""));
}

interface PageSourceOptions {
  title: string;
  description: string;
  lines: string[];
}

function pageSource({ title, description, lines }: PageSourceOptions): string {
  return [
    "---",
    `title: ${title}`,
    `description: ${description}`,
    "---",
    ...HEADER,
    ...lines,
  ].join("\n");
}

function blogIndex(listRows: string[]): string {
  return pageSource({
    title: "Blog",
    description: "Posts",
    lines: ["# Blog", "", ...listRows, ""],
  });
}

const INDEX = pageSource({
  title: "Personal site",
  description: "A site",
  lines: ["# Hi", "", "body", ""],
});

function post(body: string): string {
  return pageSource({
    title: "Post",
    description: "A post",
    lines: [body, ""],
  });
}

describe("#buildContent", () => {
  beforeEach(() => {
    setupTestContext();
    testFs._dirs.add(CONTENT_DIR);
    testFs._dirs.add(join(CONTENT_DIR, "blog"));
    testFs._files.set(join(CONTENT_DIR, "index.md"), INDEX);
    testFs._files.set(join(CONTENT_DIR, "blog/index.md"), INDEX);
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("fails naming the file when the header block is missing", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        "# Hi",
        "",
      ].join("\n"),
    );

    assert.throws(() => buildContent(), {
      message: "index.md: missing header",
    });
    assert.ok(!testFs._files.has(join(PAGES_DIR, "index.json")));
  });

  it("fails naming the file when the header rows are out of order", () => {
    const [linkLine, divider, blank] = HEADER;

    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        divider,
        linkLine,
        blank,
        "# Hi",
        "",
        "body",
        "",
      ].join("\n"),
    );

    assert.throws(() => buildContent(), {
      message: "index.md: missing header",
    });
  });

  it("fails naming the file when an extra blank row separates the fence from the header", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        "",
        "",
        ...HEADER,
        "# Hi",
        "",
      ].join("\n"),
    );

    assert.throws(() => buildContent(), {
      message: "index.md: missing header",
    });
  });

  it("fails naming the nested file when its header block is missing", () => {
    testFs._files.set(
      join(CONTENT_DIR, "blog/post.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        "# No header",
        "",
      ].join("\n"),
    );

    assert.throws(() => buildContent(), {
      message: "blog/post.md: missing header",
    });
  });

  it("fails naming the post when the blog list page does not link it", () => {
    testFs._files.set(join(CONTENT_DIR, "blog/index.md"), blogIndex([]));
    testFs._files.set(join(CONTENT_DIR, "blog/post.md"), post("body"));

    assert.throws(() => buildContent(), {
      message: "blog/post.md: missing link in blog/index.md",
    });
  });

  it("accepts the blog list page when it links every post", () => {
    testFs._files.set(join(CONTENT_DIR, "blog/post.md"), post("body"));
    testFs._files.set(
      join(CONTENT_DIR, "blog/index.md"),
      blogIndex(["- [Post](/blog/post)"]),
    );

    buildContent();

    assert.deepEqual(
      rowText(
        writtenPage(join(PAGES_DIR, "blog/post.json")).lines.slice(
          HEADER.length,
        ),
      ),
      ["body"],
    );
  });

  it("fails naming the post when the blog list page is missing", () => {
    testFs._files.delete(join(CONTENT_DIR, "blog/index.md"));
    testFs._files.set(join(CONTENT_DIR, "blog.md"), INDEX);
    testFs._files.set(join(CONTENT_DIR, "blog/post.md"), post("body"));

    assert.throws(() => buildContent(), {
      message: "blog/post.md: missing link in blog/index.md",
    });
  });

  it("writes the page artifact with highlighted lines and the raw markdown copy", () => {
    buildContent();

    const page = writtenPage(join(PAGES_DIR, "index.json"));
    assert.deepEqual(rowText(page.lines.slice(0, HEADER.length)), [
      "[elanmed.dev](/) · [blog](/blog)",
      "---",
      "",
    ]);
    assert.deepEqual(
      {
        title: page.title,
        description: page.description,
        lines: page.lines.slice(HEADER.length),
      },
      {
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
      },
    );
    assert.equal(writtenFile(join(MARKDOWN_DIR, "index.md")), `${INDEX}\n`);
  });

  it("stamps a resolved link target on every char of the link span (§14.1)", () => {
    testFs._files.set(join(CONTENT_DIR, "about.md"), INDEX);
    testFs._files.set(
      join(CONTENT_DIR, "blog/index.md"),
      blogIndex(["- [Post](/blog/post)"]),
    );
    testFs._files.set(
      join(CONTENT_DIR, "blog/post.md"),
      post("[about](../about.md)"),
    );

    buildContent();

    const page = writtenPage(join(PAGES_DIR, "blog/post.json"));
    assert.deepEqual(page.lines.slice(HEADER.length), [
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

  it("writes the screen-reader document beside the page artifact and the markdown copy", () => {
    buildContent();

    assert.equal(
      writtenFile(join(SCREEN_READER_DIR, "index.html")),
      [
        '<h2><a href="/">elanmed.dev</a> · <a href="/blog">blog</a></h2>',
        "<h1>Hi</h1>",
        "<p>body</p>",
      ].join("\n"),
    );
  });

  it("mirrors the screen-reader document into a nested directory", () => {
    buildContent();

    assert.equal(
      writtenFile(join(SCREEN_READER_DIR, "blog/index.html")),
      [
        '<h2><a href="/">elanmed.dev</a> · <a href="/blog">blog</a></h2>',
        "<h1>Hi</h1>",
        "<p>body</p>",
      ].join("\n"),
    );
  });

  it("fails naming the file when the renderer cannot handle a construct", () => {
    testFs._files.set(join(PUBLIC_DIR, "blog/spiderman-2099.jpg"), "img-bytes");
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      pageSource({
        title: "Personal site",
        description: "A site",
        lines: ["![alt](/blog/spiderman-2099.jpg)"],
      }),
    );

    assert.throws(() => buildContent(), {
      message: "index.md: unhandled markdown node image",
    });
    assert.ok(!testFs._files.has(join(PAGES_DIR, "index.json")));
  });

  it("fails naming the file and the target when an internal link does not resolve (§14.4)", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      [
        "---",
        "title: Personal site",
        "description: A site",
        "---",
        ...HEADER,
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

  it("stamps a root-absolute link to a file copied from public/ verbatim, a new tab (§14.2, §14.3)", () => {
    testFs._files.set(join(PUBLIC_DIR, "blog/spiderman-2099.jpg"), "img-bytes");
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      pageSource({
        title: "Personal site",
        description: "A site",
        lines: ["[x](/blog/spiderman-2099.jpg)"],
      }),
    );

    buildContent();

    const target = "/blog/spiderman-2099.jpg";
    const linkedCell = (ch: string, group: string) => ({
      ch,
      group,
      link: target,
      newTab: true,
    });

    assert.deepEqual(
      writtenPage(join(PAGES_DIR, "index.json")).lines.slice(HEADER.length),
      [
        [
          linkedCell("[", "punctuation.delimiter"),
          linkedCell("x", "markup.link.label"),
          linkedCell("]", "punctuation.delimiter"),
          linkedCell("(", "punctuation.delimiter"),
          linkedCell("/", "markup.link.url"),
          linkedCell("b", "markup.link.url"),
          linkedCell("l", "markup.link.url"),
          linkedCell("o", "markup.link.url"),
          linkedCell("g", "markup.link.url"),
          linkedCell("/", "markup.link.url"),
          linkedCell("s", "markup.link.url"),
          linkedCell("p", "markup.link.url"),
          linkedCell("i", "markup.link.url"),
          linkedCell("d", "markup.link.url"),
          linkedCell("e", "markup.link.url"),
          linkedCell("r", "markup.link.url"),
          linkedCell("m", "markup.link.url"),
          linkedCell("a", "markup.link.url"),
          linkedCell("n", "markup.link.url"),
          linkedCell("-", "markup.link.url"),
          linkedCell("2", "markup.link.url"),
          linkedCell("0", "markup.link.url"),
          linkedCell("9", "markup.link.url"),
          linkedCell("9", "markup.link.url"),
          linkedCell(".", "markup.link.url"),
          linkedCell("j", "markup.link.url"),
          linkedCell("p", "markup.link.url"),
          linkedCell("g", "markup.link.url"),
          linkedCell(")", "punctuation.delimiter"),
        ],
      ],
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
        ...HEADER,
        "see [gone](/missing)",
        "",
      ].join("\n"),
    );

    assert.throws(() => buildContent(), {
      message: "index.md: unknown link target /missing",
    });
  });

  it("mirrors a nested directory and maps its index.md to the directory route", () => {
    buildContent();

    assert.equal(
      writtenPage(join(PAGES_DIR, "blog/index.json")).title,
      "Personal site",
    );
    assert.equal(
      writtenFile(join(MARKDOWN_DIR, "blog/index.md")),
      `${INDEX}\n`,
    );
  });

  it("fails naming the file when the source contains a tab", () => {
    testFs._files.set(
      join(CONTENT_DIR, "index.md"),
      INDEX.replace("# Hi", "#\tHi"),
    );

    assert.throws(
      () => buildContent(),
      new RegExp("index\\.md: source contains a tab on line 8"),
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

    assert.throws(
      () => buildContent(),
      new RegExp(
        "duplicate route /blog: (.*blog/index\\.md.*blog\\.md|.*blog\\.md.*blog/index\\.md)",
      ),
    );
  });
});
