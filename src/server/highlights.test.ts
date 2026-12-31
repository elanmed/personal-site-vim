import assert from "node:assert/strict";
import { describe, it } from "node:test";
import Markdown from "@tree-sitter-grammars/tree-sitter-markdown";
import Parser, { Query } from "tree-sitter";
import {
  captures,
  highlightQueries,
  paint,
  type HighlightCapture,
} from "#src/server/highlights.ts";

describe("#paint", () => {
  it("gives every char the text group when no capture claims it", () => {
    assert.deepEqual(paint(3, []), ["text", "text", "text"]);
  });

  it("paints the smaller span over the larger one in the same pass (§4.5)", () => {
    assert.deepEqual(
      paint(4, [
        [
          { group: "markup.strong", pattern: 0, start: 0, end: 4 },
          { group: "markup.italic", pattern: 1, start: 1, end: 3 },
        ],
      ]),
      ["markup.strong", "markup.italic", "markup.italic", "markup.strong"],
    );
  });

  it("paints the inline pass over the block pass (§4.5)", () => {
    assert.deepEqual(
      paint(3, [
        [{ group: "markup.heading.1", pattern: 0, start: 0, end: 3 }],
        [{ group: "markup.italic", pattern: 0, start: 1, end: 2 }],
      ]),
      ["markup.heading.1", "markup.italic", "markup.heading.1"],
    );
  });

  describe("when two captures cover the same span", () => {
    it("lets the later pattern in the .scm win, whatever the match order (§4.5)", () => {
      const captures: HighlightCapture[] = [
        { group: "markup.heading.2", pattern: 7, start: 0, end: 3 },
        { group: "markup.heading.1", pattern: 2, start: 0, end: 3 },
      ];
      const expected = [
        "markup.heading.2",
        "markup.heading.2",
        "markup.heading.2",
      ];

      assert.deepEqual(paint(3, [captures]), expected);
      assert.deepEqual(paint(3, [[...captures].reverse()]), expected);
    });
  });
});

describe("#captures", () => {
  it("throws when a capture is outside the Highlight group vocabulary", () => {
    const parser = new Parser();
    parser.setLanguage(Markdown);
    const tree = parser.parse("hello\n");

    assert.throws(
      () => captures(tree.rootNode, new Query(Markdown, "(inline) @variable")),
      new Error("unknown highlight capture: variable"),
    );
  });

  it("splits a quote marker token into markup.quote chars and punctuation.special indent (§4.4)", () => {
    const parser = new Parser();
    parser.setLanguage(Markdown);
    const tree = parser.parse("> > deep\n");

    assert.deepEqual(
      captures(tree.rootNode, highlightQueries.block).map(
        ({ group, start, end }) => ({ group, start, end }),
      ),
      [
        { group: "markup.quote", start: 0, end: 1 },
        { group: "punctuation.special", start: 1, end: 2 },
        { group: "markup.quote", start: 2, end: 3 },
        { group: "punctuation.special", start: 3, end: 4 },
      ],
    );
  });
});
