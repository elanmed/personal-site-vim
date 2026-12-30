import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatMarkdown, staleMarkdownFiles } from "#src/build/markdown-eof.ts";

describe("#formatMarkdown", () => {
  it("formats unformatted markdown and ends it with two newlines", async () => {
    assert.equal(
      await formatMarkdown("# Title\nsome    text\n", "content/post.md"),
      "# Title\n\nsome text\n\n",
    );
  });

  it("leaves markdown that already ends in two newlines alone", async () => {
    assert.equal(
      await formatMarkdown("# Title\n\n", "content/post.md"),
      "# Title\n\n",
    );
  });

  it("collapses extra trailing blank lines to two newlines", async () => {
    assert.equal(
      await formatMarkdown("# Title\n\n\n\n", "content/post.md"),
      "# Title\n\n",
    );
  });
});

describe("#staleMarkdownFiles", () => {
  it("returns the expected contents of the files whose bytes differ", async () => {
    const sources: Record<string, string> = {
      "a.md": "# A\n",
      "b.md": "# B\n\n",
    };
    const stale = await staleMarkdownFiles(["a.md", "b.md"], (path) => {
      const source = sources[path];
      assert.ok(source !== undefined);
      return source;
    });

    assert.deepEqual(stale, { "a.md": "# A\n\n" });
  });
});
