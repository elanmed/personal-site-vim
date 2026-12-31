import Markdown from "@tree-sitter-grammars/tree-sitter-markdown";
import Parser, { Query } from "tree-sitter";
import { blockHighlights } from "#src/server/queries/highlights.ts";
import { inlineHighlights } from "#src/server/queries/inline-highlights.ts";
import { groupNameSchema } from "#src/shared/schema.ts";
import type { GroupName } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";

export interface HighlightCapture {
  group: GroupName;
  pattern: number;
  start: number;
  end: number;
}

export const highlightQueries = {
  block: new Query(Markdown, blockHighlights),
  inline: new Query(Markdown.inline, inlineHighlights),
};

export function visit(
  node: Parser.SyntaxNode,
  fn: (node: Parser.SyntaxNode) => void,
): void {
  fn(node);

  for (const child of node.namedChildren) {
    visit(child, fn);
  }
}

export function captures(
  node: Parser.SyntaxNode,
  query: Query,
): HighlightCapture[] {
  const result: HighlightCapture[] = [];

  for (const match of query.matches(node)) {
    for (const capture of match.captures) {
      result.push(...spansOf(capture, match.pattern));
    }
  }

  return result;
}

// Last write wins: block, inline then code pass, largest span first, equal
// spans by the later pattern in the query (§4.5). A synthetic capture, one
// that comes from no query, passes pattern -1 to sort before every query
// pattern.
export function paint(
  length: number,
  passes: readonly HighlightCapture[][],
): GroupName[] {
  const groups: GroupName[] = Array.from({ length }, () => "text");

  for (const pass of passes) {
    const ordered = [...pass].sort(comparePaintOrder);

    for (const capture of ordered) {
      for (let at = capture.start; at < capture.end; at += 1) {
        groups[at] = capture.group;
      }
    }
  }

  return groups;
}

function comparePaintOrder(a: HighlightCapture, b: HighlightCapture): number {
  const spanDifference = b.end - b.start - (a.end - a.start);

  if (spanDifference !== 0) return spanDifference;

  return a.pattern - b.pattern;
}

function spansOf(
  capture: Parser.QueryCapture,
  pattern: number,
): HighlightCapture[] {
  const { node } = capture;
  const group = toGroupName(capture.name);

  if (
    node.type !== "block_continuation" &&
    node.type !== "block_quote_marker"
  ) {
    return [{ group, pattern, start: node.startIndex, end: node.endIndex }];
  }

  // Both tokens mix the `>` quote markers with container indentation
  // (`"> > "`): the `>` chars are `markup.quote`, the rest indentation.
  const spans: HighlightCapture[] = [];
  let start = 0;
  let inQuote = node.text.startsWith(">");

  for (let at = 1; at <= node.text.length; at += 1) {
    const isQuote = node.text[at] === ">";

    if (at === node.text.length || isQuote !== inQuote) {
      spans.push({
        group: inQuote ? "markup.quote" : "punctuation.special",
        pattern,
        start: node.startIndex + start,
        end: node.startIndex + at,
      });
      start = at;
      inQuote = isQuote;
    }
  }

  return spans;
}

function toGroupName(name: string): GroupName {
  const parsed = tryCatch(() => groupNameSchema.parse(name));

  if (!parsed.ok) {
    throw new Error(`unknown highlight capture: ${name}`);
  }

  return parsed.value;
}
