import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { splitFrontmatter } from "#src/server/frontmatter.ts";

describe("#splitFrontmatter", () => {
  it("reads title and description and returns the body after the fence", () => {
    const raw = [
      "---",
      "title: Personal site",
      "description: A site",
      "---",
      "# Personal site",
      "",
      "body",
    ].join("\n");

    assert.deepEqual(splitFrontmatter(raw), {
      frontmatter: { title: "Personal site", description: "A site" },
      body: "# Personal site\n\nbody",
    });
  });

  it("drops the blank line between the closing fence and the body", () => {
    const raw = [
      "---",
      "title: Personal site",
      "description: A site",
      "---",
      "",
      "# Personal site",
    ].join("\n");

    assert.deepEqual(splitFrontmatter(raw), {
      frontmatter: { title: "Personal site", description: "A site" },
      body: "# Personal site",
    });
  });

  it("ignores unknown keys", () => {
    const raw = [
      "---",
      "title: Personal site",
      "description: A site",
      "draft: true",
      "---",
      "body",
    ].join("\n");

    assert.deepEqual(splitFrontmatter(raw).frontmatter, {
      title: "Personal site",
      description: "A site",
    });
  });

  it("throws when the file does not start with a fence", () => {
    assert.throws(
      () => splitFrontmatter("# Personal site\n\nbody\n"),
      new RegExp("missing frontmatter"),
    );
  });

  it("throws when the frontmatter fence never closes", () => {
    const raw = ["---", "title: Personal site", "description: A site"].join(
      "\n",
    );

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp("frontmatter has no closing ---"),
    );
  });

  it("throws when the YAML is malformed", () => {
    const raw = ["---", "title: [unclosed", "---", "body"].join("\n");

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp("malformed frontmatter"),
    );
  });

  it("throws when the frontmatter is not a mapping", () => {
    const raw = ["---", "- one", "- two", "---", "body"].join("\n");

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp(
        "invalid frontmatter: Invalid input: expected object, received array",
      ),
    );
  });

  it("throws when the title is missing", () => {
    const raw = ["---", "description: A site", "---", "body"].join("\n");

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp(
        "invalid frontmatter: title: Invalid input: expected string, received undefined",
      ),
    );
  });

  it("throws when the description is missing", () => {
    const raw = ["---", "title: Personal site", "---", "body"].join("\n");

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp(
        "invalid frontmatter: description: Invalid input: expected string, received undefined",
      ),
    );
  });

  it("throws when the title is empty", () => {
    const raw = ["---", "title: ''", "description: A site", "---", "body"].join(
      "\n",
    );

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp(
        "invalid frontmatter: title: Too small: expected string to have >=1 characters",
      ),
    );
  });

  it("throws when the description is not a string", () => {
    const raw = [
      "---",
      "title: Personal site",
      "description: 3",
      "---",
      "body",
    ].join("\n");

    assert.throws(
      () => splitFrontmatter(raw),
      new RegExp(
        "invalid frontmatter: description: Invalid input: expected string, received number",
      ),
    );
  });
});
