import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inlineSpans, parseDocument } from "#src/server/markdown.ts";
import type { Line } from "#src/shared/types.ts";

function text(value: string): Line {
  return Array.from(value, (ch) => ({ ch, group: "text" }));
}

function linesOf(source: string): string[][] {
  return parseDocument(source).lines.map((line) => line.map((char) => char.ch));
}

describe("#parseDocument", () => {
  it("gives every char the text group", () => {
    assert.deepEqual(parseDocument("# Hi\n").lines, [[...text("# Hi")]]);
  });

  it("drops the trailing newline instead of adding an empty Line", () => {
    assert.deepEqual(linesOf("# Hi\n"), [["#", " ", "H", "i"]]);
  });

  it("keeps an empty source line as an empty Line", () => {
    assert.deepEqual(linesOf("one\n\ntwo\n"), [
      ["o", "n", "e"],
      [],
      ["t", "w", "o"],
    ]);
  });

  it("keeps the spaces of a whitespace-only line and trailing spaces", () => {
    assert.deepEqual(linesOf("one  \n  \n"), [
      ["o", "n", "e", " ", " "],
      [" ", " "],
    ]);
  });

  it("folds a hard-wrapped paragraph into one Line joined by a space", () => {
    assert.deepEqual(linesOf("one two\nthree four\n\nnext\n"), [
      [
        "o",
        "n",
        "e",
        " ",
        "t",
        "w",
        "o",
        " ",
        "t",
        "h",
        "r",
        "e",
        "e",
        " ",
        "f",
        "o",
        "u",
        "r",
      ],
      [],
      ["n", "e", "x", "t"],
    ]);
  });

  it("keeps the authored newlines of a fenced code block", () => {
    assert.deepEqual(linesOf("```ts\nconst a = 1;\n```\n"), [
      ["`", "`", "`", "t", "s"],
      Array.from("const a = 1;"),
      ["`", "`", "`"],
    ]);
  });

  it("throws naming the line when the source contains a tab", () => {
    assert.throws(
      () => parseDocument("one\n\n- \titem\n"),
      new RegExp("source contains a tab on line 3"),
    );
  });
});

describe("#inlineSpans", () => {
  it("lists the inline content of each paragraph", () => {
    const source = "one **bold**\n\n- two\n";

    assert.deepEqual(
      inlineSpans(source).map((span) => source.slice(span.start, span.end)),
      ["one **bold**", "two"],
    );
  });

  it("drops the block continuation markers from a quote", () => {
    const source = "> quote\n> more\n";

    assert.deepEqual(inlineSpans(source), [
      { start: 2, end: 8 },
      { start: 10, end: 14 },
    ]);
  });

  it("drops the list indent from a continuation line", () => {
    const source = "- item\n  more\n";

    assert.deepEqual(inlineSpans(source), [
      { start: 2, end: 7 },
      { start: 9, end: 13 },
    ]);
  });
});
