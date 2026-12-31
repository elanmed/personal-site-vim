import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { splitFrontmatter } from "#src/server/frontmatter.ts";
import { parseMarkdown } from "#src/server/markdown.ts";
import { renderScreenReaderDocument } from "#src/server/screen-reader-document.ts";
import { testLinkContext, testMarkdown } from "#src/server/test-helpers.ts";

const CONTEXT = testLinkContext("index.md");

function rendered(source: string): string {
  return renderScreenReaderDocument(parseMarkdown(source, CONTEXT));
}

describe("#renderScreenReaderDocument", () => {
  it("renders a paragraph as p with its source rows folded onto one line", () => {
    assert.equal(rendered("one\ntwo\n"), "<p>one two</p>");
  });

  it("renders an atx heading as h1–h6 by its marker", () => {
    assert.equal(
      rendered("# One\n## Two\n### Three\n#### Four\n##### Five\n###### Six\n"),
      "<h1>One</h1>\n<h2>Two</h2>\n<h3>Three</h3>\n<h4>Four</h4>\n<h5>Five</h5>\n<h6>Six</h6>",
    );
  });

  it("renders a setext heading as h1 or h2", () => {
    assert.equal(
      rendered("One\n===\n\nTwo\n---\n"),
      "<h1>One</h1>\n<h2>Two</h2>",
    );
  });

  it("renders an unordered list as ul with its items", () => {
    assert.equal(
      rendered("- one\n- two\n"),
      "<ul><li>one</li>\n<li>two</li></ul>",
    );
  });

  it("renders an ordered list as ol with its items", () => {
    assert.equal(
      rendered("1. one\n2. two\n"),
      "<ol><li>one</li>\n<li>two</li></ol>",
    );
  });

  it("renders a nested list inside its item", () => {
    assert.equal(
      rendered("- one\n  - nested\n"),
      "<ul><li>one\n<ul><li>nested</li></ul></li></ul>",
    );
  });

  it("renders a blockquote with its paragraph", () => {
    assert.equal(
      rendered("> quote\n> more\n"),
      "<blockquote><p>quote more</p></blockquote>",
    );
  });

  it("renders a fenced code block with the fence language as a class", () => {
    assert.equal(
      rendered("```ts\nconst a = 1;\n```\n"),
      '<pre><code class="language-ts">const a = 1;\n</code></pre>',
    );
  });

  it("leaves a fence's quote markers out of its code", () => {
    assert.equal(
      rendered("> ```ts\n> const a = 1;\n> ```\n"),
      '<blockquote><pre><code class="language-ts">const a = 1;\n</code></pre></blockquote>',
    );
  });

  it("emits no language class for a fence with no language", () => {
    assert.equal(
      rendered("```\nplain\n```\n"),
      "<pre><code>plain\n</code></pre>",
    );
  });

  it("renders a thematic break as hr", () => {
    assert.equal(rendered("---\n"), "<hr>");
  });

  it("escapes the html characters of a paragraph's text", () => {
    assert.equal(
      rendered("one < two & three\n"),
      "<p>one &lt; two &amp; three</p>",
    );
  });

  describe("when the markdown has inline constructs", () => {
    it("renders emphasis, strong emphasis and strikethrough", () => {
      assert.equal(
        rendered("*em* **strong** ~~gone~~\n"),
        "<p><em>em</em> <strong>strong</strong> <del>gone</del></p>",
      );
    });

    it("renders inline code", () => {
      assert.equal(
        rendered("see `code` here\n"),
        "<p>see <code>code</code> here</p>",
      );
    });

    it("renders a backslash escape as the escaped character", () => {
      assert.equal(rendered("a \\* b\n"), "<p>a * b</p>");
    });

    it("renders a hard line break as br", () => {
      assert.equal(rendered("one\\\ntwo\n"), "<p>one<br>two</p>");
    });
  });

  describe("when the markdown has a link", () => {
    it("anchors only the label, with the target the grid follows", () => {
      assert.equal(
        rendered("see [about](about.md) here\n"),
        '<p>see <a href="/about">about</a> here</p>',
      );
    });

    it("keeps the label's own emphasis inside the anchor", () => {
      assert.equal(
        rendered("[the *blog*](/blog)\n"),
        '<p><a href="/blog">the <em>blog</em></a></p>',
      );
    });

    it("adds target and rel when the target opens a new tab", () => {
      assert.equal(
        rendered("[docs](https://example.com)\n"),
        '<p><a href="https://example.com" target="_blank" rel="noopener">docs</a></p>',
      );
    });

    it("renders an autolink as an anchor of its url", () => {
      assert.equal(
        rendered("<https://example.com>\n"),
        '<p><a href="https://example.com" target="_blank" rel="noopener">https://example.com</a></p>',
      );
    });

    it("resolves a shortcut link through its reference definition", () => {
      assert.equal(
        rendered("[about]\n\n[about]: about.md\n"),
        '<p><a href="/about">about</a></p>',
      );
    });

    it("renders a link with no resolved target as its label alone", () => {
      assert.equal(rendered("[section](#section)\n"), "<p>section</p>");
    });
  });

  it("renders only the body splitFrontmatter slices off", () => {
    const { body } = splitFrontmatter(testMarkdown);

    assert.equal(rendered(body), "<h1>Personal site</h1>");
  });

  describe("when the markdown has a construct the renderer does not handle", () => {
    it("throws naming the node type of an image", () => {
      assert.throws(() => rendered("![alt](/blog/spiderman-2099.jpg)\n"), {
        message: "unhandled markdown node image",
      });
    });

    it("throws naming the node type of a raw html block", () => {
      assert.throws(() => rendered("<div>html</div>\n"), {
        message: "unhandled markdown node html_block",
      });
    });

    it("throws naming the node type of a table", () => {
      assert.throws(() => rendered("| a |\n| - |\n| b |\n"), {
        message: "unhandled markdown node pipe_table",
      });
    });
  });
});
