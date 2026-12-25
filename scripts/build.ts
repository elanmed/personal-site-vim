import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { root } from "#src/root.ts";
import type { Char, Document, GroupName } from "#src/types.ts";

function paint(text: string, group: GroupName): Char[] {
  return Array.from(text, (ch) => ({ ch, group }));
}

function linked(text: string, group: GroupName, link: string): Char[] {
  return Array.from(text, (ch) => ({ ch, group, link }));
}

const link = "https://example.com";

const document: Document = {
  lines: [
    [
      ...paint("#", "punctuation.special"),
      ...paint(" ", "text"),
      ...paint("Personal site", "markup.heading.1"),
    ],
    [],
    paint(
      "A markdown-backed personal site renders each document as a grid of character cells.",
      "text",
    ),
    [],
    [
      ...paint("##", "punctuation.special"),
      ...paint(" ", "text"),
      ...paint("Markdown in v1", "markup.heading.2"),
    ],
    [],
    [
      ...paint("Every ", "text"),
      ...paint("**", "punctuation.delimiter"),
      ...paint("bold", "markup.strong"),
      ...paint("**", "punctuation.delimiter"),
      ...paint(" word, every ", "text"),
      ...paint("*", "punctuation.delimiter"),
      ...paint("italic", "markup.italic"),
      ...paint("*", "punctuation.delimiter"),
      ...paint(" phrase, some ", "text"),
      ...paint("`", "punctuation.delimiter"),
      ...paint("inline code", "markup.raw"),
      ...paint("`", "punctuation.delimiter"),
      ...paint(", and a ", "text"),
      ...paint("[", "punctuation.delimiter"),
      ...linked("link", "markup.link.label", link),
      ...paint("](", "punctuation.delimiter"),
      ...linked(link, "markup.link.url", link),
      ...paint(") render verbatim — syntax glyphs included.", "text"),
    ],
    [],
    [
      ...paint("-", "markup.list"),
      ...paint(" headings, paragraphs, emphasis and strong", "text"),
    ],
    [
      ...paint("-", "markup.list"),
      ...paint(" inline code, links, lists and blockquotes", "text"),
    ],
    [...paint("-", "markup.list"), ...paint(" fenced code blocks", "text")],
    [],
    [...paint("1.", "markup.list"), ...paint(" First item", "text")],
    [...paint("2.", "markup.list"), ...paint(" Second item", "text")],
    [],
    [
      ...paint(">", "markup.quote"),
      ...paint(
        " Verbatim means every source character stays on the grid too.",
        "text",
      ),
    ],
    [],
    [...paint("```", "punctuation.delimiter"), ...paint("ts", "markup.raw")],
    paint('const grid = "characters";', "markup.raw"),
    paint('const keys = "hjkl";', "markup.raw"),
    paint("```", "punctuation.delimiter"),
  ],
};

const outputPath = `${root}/dist/index.json`;

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`);

console.log(`wrote ${outputPath}`);
