import Markdown from "@tree-sitter-grammars/tree-sitter-markdown";
import Parser from "tree-sitter";
import { assertAtBuildtime, assertAtRuntime } from "#src/server/asserts.ts";
import type { Char, Document, Line } from "#src/shared/types.ts";

export interface TextSpan {
  start: number;
  end: number;
}

// The block grammar parses the document into block nodes whose inline text is
// left as empty `inline` placeholders, filled in later by the inline grammar.
const blockParser = new Parser();
blockParser.setLanguage(Markdown);

const inlineParser = new Parser();
inlineParser.setLanguage(Markdown.inline);

// Two passes: blocks, then inline content over the placeholder ranges.
export function parseDocument(source: string): Document {
  assertNoTabs(source);

  const blockTree = blockParser.parse(source);
  parseInlines(source, blockTree);

  return { lines: buildLines(source, blockTree) };
}

export function inlineSpans(source: string): TextSpan[] {
  assertNoTabs(source);

  return includedRanges(blockParser.parse(source)).map((range) => ({
    start: range.startIndex,
    end: range.endIndex,
  }));
}

function parseInlines(text: string, blockTree: Parser.Tree): Parser.Tree {
  assertAtRuntime(blockTree.rootNode.text === text);

  return inlineParser.parse(text, undefined, {
    includedRanges: includedRanges(blockTree),
  });
}

// The ranges the inline grammar parses: each `inline` node's span minus its
// named children, the `block_continuation` markers (`> `, list indentation).
function includedRanges(blockTree: Parser.Tree): Parser.Range[] {
  const ranges: Parser.Range[] = [];

  visit(blockTree.rootNode, (node) => {
    if (node.type !== "inline") return;

    ranges.push(...rangesWithout(node));
  });

  return ranges;
}

function rangesWithout(node: Parser.SyntaxNode): Parser.Range[] {
  const ranges: Parser.Range[] = [];
  let cursor = node.startIndex;
  let position = node.startPosition;

  for (const child of node.namedChildren) {
    if (child.startIndex > cursor) {
      ranges.push({
        startIndex: cursor,
        endIndex: child.startIndex,
        startPosition: position,
        endPosition: child.startPosition,
      });
    }

    cursor = child.endIndex;
    position = child.endPosition;
  }

  if (node.endIndex > cursor) {
    ranges.push({
      startIndex: cursor,
      endIndex: node.endIndex,
      startPosition: position,
      endPosition: node.endPosition,
    });
  }

  return ranges;
}

// One Line per source row. A paragraph that spans several rows folds into one
// Line, its rows joined by a space; code blocks keep their authored newlines.
function buildLines(text: string, tree: Parser.Tree): Line[] {
  const rows = splitRows(text);
  const owners = paragraphOwners(tree);
  const lines: Line[] = [];
  let current: Line | undefined;
  let owner: number | undefined;

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    assertAtBuildtime(row !== undefined);

    const rowOwner = owners.get(index);

    if (current !== undefined && rowOwner !== undefined && rowOwner === owner) {
      current.push(spaceChar(), ...toChars(row));
      continue;
    }

    current = toChars(row);
    owner = rowOwner;
    lines.push(current);
  }

  return lines;
}

// Maps every source row a paragraph covers to that paragraph, so buildLines
// knows which rows to fold together.
function paragraphOwners(tree: Parser.Tree): Map<number, number> {
  const owners = new Map<number, number>();

  visit(tree.rootNode, (node) => {
    if (node.type !== "paragraph") return;

    const startRow = node.startPosition.row;
    // A node ending at column 0 ends at the start of the row after its content.
    const lastRow =
      node.endPosition.column === 0
        ? node.endPosition.row - 1
        : node.endPosition.row;

    for (let row = startRow; row <= lastRow; row++) {
      owners.set(row, node.startIndex);
    }
  });

  return owners;
}

function splitRows(text: string): string[] {
  const rows = text.split("\n");

  // A trailing newline ends the last row; it does not start an empty one.
  if (rows.length > 1 && rows[rows.length - 1] === "") {
    rows.pop();
  }

  return rows;
}

function toChars(row: string): Line {
  return Array.from(row, (ch): Char => ({ ch, group: "text" }));
}

function spaceChar(): Char {
  return { ch: " ", group: "text" };
}

// Prettier writes spaces; a tab that survives (in code fences or inline code)
// would break the one-char-one-cell column arithmetic.
export function assertNoTabs(source: string): void {
  const rows = source.split("\n");

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    assertAtBuildtime(row !== undefined);

    if (row.includes("\t")) {
      throw new Error(`source contains a tab on line ${String(index + 1)}`);
    }
  }
}

function visit(
  node: Parser.SyntaxNode,
  fn: (node: Parser.SyntaxNode) => void,
): void {
  fn(node);

  for (const child of node.namedChildren) {
    visit(child, fn);
  }
}
