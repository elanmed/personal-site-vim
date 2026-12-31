import Markdown from "@tree-sitter-grammars/tree-sitter-markdown";
import Parser from "tree-sitter";
import {
  type HighlightCapture,
  captures,
  highlightQueries,
  paint,
  visit,
} from "#src/server/highlights.ts";
import { codeCaptures } from "#src/server/fences.ts";
import { type LinkContext, linkTarget } from "#src/server/links.ts";
import { assertAtBuildtime, assertAtRuntime } from "#src/shared/asserts.ts";
import type {
  Document,
  GroupName,
  LinkTarget,
  MdCell,
} from "#src/shared/types.ts";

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

interface PositionedChar {
  ch: string;
  offset: number;
}

interface SourceRow {
  text: string;
  start: number;
}

export interface ParsedInline {
  tree: Parser.Tree;
  offset: number;
  source: string;
}

// The trees both renditions walk, cut from one parse: the block tree, the
// inline tree of each of its `inline` placeholders, and the source they share.
// A second consumer resolves a link destination the Document's way, through
// `linkTarget` and this context.
export interface MarkdownParse {
  source: string;
  blockTree: Parser.Tree;
  inlines: readonly ParsedInline[];
  linkContext: LinkContext;
}

export function parseMarkdown(
  source: string,
  linkContext: LinkContext,
): MarkdownParse {
  assertNoTabs(source);

  const blockTree = blockParser.parse(source);

  return {
    source,
    blockTree,
    inlines: parseInlines(source, blockTree),
    linkContext,
  };
}

// Three passes: blocks, inline content over the placeholder ranges, then the
// captures of each highlighted code fence.
export function documentFromParse(parse: MarkdownParse): Document {
  const groups = paint(parse.source.length, [
    captures(parse.blockTree.rootNode, highlightQueries.block),
    inlineCaptures(parse.inlines),
    codeCaptures(parse.blockTree),
  ]);
  const links = linkTargetsByOffset(parse);

  return {
    lines: buildLines(parse.source, parse.blockTree).map((line) =>
      line.map(({ ch, offset }) =>
        mdCell(ch, groupAt(groups, offset), links.get(offset)),
      ),
    ),
  };
}

function mdCell(
  ch: string,
  group: GroupName,
  link: LinkTarget | undefined,
): MdCell {
  if (link === undefined) return { ch, group };
  if (link.newTab) return { ch, group, link: link.href, newTab: true };

  return { ch, group, link: link.href };
}

function linkTargetsByOffset({
  inlines,
  linkContext,
}: MarkdownParse): Map<number, LinkTarget> {
  const links = new Map<number, LinkTarget>();

  for (const inline of inlines) {
    visit(inline.tree.rootNode, (node) => {
      if (node.type !== "inline_link") return;

      const destination = node.children.find(
        (child) => child.type === "link_destination",
      );
      if (destination === undefined) return;

      const destinationText = inline.source.slice(
        destination.startIndex,
        destination.endIndex,
      );
      const target = linkTarget(destinationText, linkContext);
      if (target === undefined) return;

      const start = inline.offset + node.startIndex;
      const end = inline.offset + node.endIndex;

      for (let offset = start; offset < end; offset += 1) {
        links.set(offset, target);
      }
    });
  }

  return links;
}

function groupAt(groups: GroupName[], offset: number): GroupName {
  const group = groups[offset];
  assertAtBuildtime(group !== undefined);

  return group;
}

export function inlineSpans(source: string): TextSpan[] {
  assertNoTabs(source);

  return includedRanges(blockParser.parse(source)).map((range) => ({
    start: range.startIndex,
    end: range.endIndex,
  }));
}

// Each `inline` node is parsed on its own: a parse spanning the whole document
// lets an unpaired delimiter in a later block re-open emphasis in an earlier one.
function parseInlines(text: string, blockTree: Parser.Tree): ParsedInline[] {
  assertAtRuntime(blockTree.rootNode.text === text);

  const inlines: ParsedInline[] = [];

  visit(blockTree.rootNode, (node) => {
    if (node.type !== "inline") return;

    inlines.push(parseInline(text, node));
  });

  return inlines;
}

function parseInline(text: string, node: Parser.SyntaxNode): ParsedInline {
  const source = text.slice(node.startIndex, node.endIndex);
  const parseInput = separateDigitsFromUnderscores(source);
  const ranges = rangesWithout(node).map((range) => relativeRange(range, node));

  const tree =
    ranges.length === 0
      ? inlineParser.parse(parseInput)
      : inlineParser.parse(parseInput, undefined, { includedRanges: ranges });

  return { tree, offset: node.startIndex, source };
}

// The inline grammar's `_digits` token (`/[0-9][0-9_]*/`) swallows an
// underscore right after a digit, so `_September 14, 2022_` never closes its
// emphasis. Parsing a same-length copy with that digit read as a letter keeps
// every offset while letting the underscore close; the rendered chars and link
// destinations still come from `source`.
function separateDigitsFromUnderscores(source: string): string {
  const chars = source.split("");

  for (let index = 1; index < chars.length; index++) {
    const current = chars[index];
    const previous = chars[index - 1];
    assertAtBuildtime(current !== undefined);
    assertAtBuildtime(previous !== undefined);

    if (current === "_" && isDigit(previous)) {
      chars[index - 1] = "a";
    }
  }

  return chars.join("");
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function relativeRange(
  range: Parser.Range,
  origin: Parser.SyntaxNode,
): Parser.Range {
  return {
    startIndex: range.startIndex - origin.startIndex,
    endIndex: range.endIndex - origin.startIndex,
    startPosition: relativePoint(range.startPosition, origin.startPosition),
    endPosition: relativePoint(range.endPosition, origin.startPosition),
  };
}

function relativePoint(
  point: Parser.Point,
  origin: Parser.Point,
): Parser.Point {
  const row = point.row - origin.row;

  return {
    row,
    column: row === 0 ? point.column - origin.column : point.column,
  };
}

function inlineCaptures(inlines: readonly ParsedInline[]): HighlightCapture[] {
  return inlines.flatMap((inline) =>
    captures(inline.tree.rootNode, highlightQueries.inline).map((capture) => ({
      group: capture.group,
      pattern: capture.pattern,
      start: capture.start + inline.offset,
      end: capture.end + inline.offset,
    })),
  );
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

// One MdRow per source row. A paragraph that spans several rows folds into one
// MdRow, its rows joined by a space; code blocks keep their authored newlines.
function buildLines(text: string, tree: Parser.Tree): PositionedChar[][] {
  const rows = splitRows(text);
  const owners = paragraphOwners(tree);
  const lines: PositionedChar[][] = [];
  let current: PositionedChar[] | undefined;
  let owner: number | undefined;

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    assertAtBuildtime(row !== undefined);

    const rowOwner = owners.get(index);

    if (current !== undefined && rowOwner !== undefined && rowOwner === owner) {
      // The fold swaps the row's newline for a space, at the newline's offset.
      current.push({ ch: " ", offset: row.start - 1 });
    } else {
      current = [];
      lines.push(current);
      owner = rowOwner;
    }

    current.push(...positionedChars(row));
  }

  return lines;
}

function positionedChars(row: SourceRow): PositionedChar[] {
  const chars: PositionedChar[] = [];
  let offset = row.start;

  for (const ch of row.text) {
    chars.push({ ch, offset });
    offset += ch.length;
  }

  return chars;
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

function splitRows(text: string): SourceRow[] {
  const rows = text.split("\n");

  // Trailing newlines end the last row; they do not start empty ones.
  while (rows.length > 1 && rows[rows.length - 1] === "") {
    rows.pop();
  }

  let start = 0;

  return rows.map((row) => {
    const sourceRow = { text: row, start };
    start += row.length + 1;
    return sourceRow;
  });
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
