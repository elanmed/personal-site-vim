import type Parser from "tree-sitter";
import { visit } from "#src/server/highlights.ts";
import { type LinkContext, linkTarget } from "#src/server/links.ts";
import {
  type MarkdownParse,
  type ParsedInline,
  type TextSpan,
} from "#src/server/markdown.ts";
import { assertAtBuildtime, assertAtRuntime } from "#src/shared/asserts.ts";
import type { LinkTarget } from "#src/shared/types.ts";

// What the block tier hands the renderer: the block tree, the inline tree of
// each of its `inline` placeholders, and the reference definitions a shortcut
// link resolves against.
interface RenderContext {
  source: string;
  inlines: ReadonlyMap<number, ParsedInline>;
  references: ReadonlyMap<string, string>;
  linkContext: LinkContext;
}

// One `inline` placeholder's parse, plus the block markers whose spans the
// inline grammar never saw.
interface InlineContext {
  source: string;
  excluded: readonly TextSpan[];
  references: ReadonlyMap<string, string>;
  linkContext: LinkContext;
}

// Markers are the punctuation of a block's own syntax: it means nothing to a
// reader, so it renders as nothing.
const MARKERS = new Set([
  "block_continuation",
  "block_quote_marker",
  "list_marker_dot",
  "list_marker_minus",
  "list_marker_parenthesis",
  "list_marker_plus",
  "list_marker_star",
  "task_list_marker_checked",
  "task_list_marker_unchecked",
  "atx_h1_marker",
  "atx_h2_marker",
  "atx_h3_marker",
  "atx_h4_marker",
  "atx_h5_marker",
  "atx_h6_marker",
  "setext_h1_underline",
  "setext_h2_underline",
  "fenced_code_block_delimiter",
  "info_string",
]);

const ORDERED_MARKERS = new Set(["list_marker_dot", "list_marker_parenthesis"]);

// The Document's markdown as semantic HTML, from the same parse: the trees the
// grid is painted from, walked instead for the elements a screen reader reads.
export function renderScreenReaderDocument(parse: MarkdownParse): string {
  return blocksHtml(parse.blockTree.rootNode.namedChildren, {
    source: parse.source,
    inlines: inlinesByOffset(parse),
    references: referenceDestinations(parse),
    linkContext: parse.linkContext,
  });
}

function blocksHtml(
  nodes: readonly Parser.SyntaxNode[],
  ctx: RenderContext,
): string {
  return nodes
    .map((node) => blockHtml(node, ctx))
    .filter((html) => html !== "")
    .join("\n");
}

function blockHtml(node: Parser.SyntaxNode, ctx: RenderContext): string {
  if (MARKERS.has(node.type)) return "";

  switch (node.type) {
    case "document":
    case "section":
      return blocksHtml(node.namedChildren, ctx);
    case "atx_heading":
    case "setext_heading":
      return headingHtml(node, ctx);
    case "paragraph":
      return `<p>${paragraphContent(node, ctx)}</p>`;
    case "list":
      return listHtml(node, ctx);
    case "list_item":
      return listItemHtml(node, ctx);
    case "block_quote":
      return `<blockquote>${blocksHtml(node.namedChildren, ctx)}</blockquote>`;
    case "fenced_code_block":
      return fenceHtml(node, ctx);
    case "thematic_break":
      return "<hr>";
    case "link_reference_definition":
      return "";
    default:
      throw new Error(`unhandled markdown node ${node.type}`);
  }
}

function headingHtml(node: Parser.SyntaxNode, ctx: RenderContext): string {
  const tag = `h${String(headingLevel(node))}`;
  const content = findDescendant(node, (child) => child.type === "inline");

  assertAtRuntime(content !== undefined);

  return `<${tag}>${inlineHtml(content, ctx)}</${tag}>`;
}

function headingLevel(node: Parser.SyntaxNode): number {
  if (node.type === "atx_heading") {
    const marker = node.namedChildren.find((child) =>
      child.type.endsWith("_marker"),
    );

    assertAtRuntime(marker !== undefined);

    return marker.text.length;
  }

  const underline = node.namedChildren.find((child) =>
    child.type.endsWith("_underline"),
  );

  assertAtRuntime(underline !== undefined);

  return underline.text.startsWith("=") ? 1 : 2;
}

function paragraphContent(node: Parser.SyntaxNode, ctx: RenderContext): string {
  const content = firstOfType(node, "inline");

  return content === undefined ? "" : inlineHtml(content, ctx);
}

// A list item's own paragraphs read as its label, not as a paragraph of their
// own; a nested block keeps its element.
function listItemHtml(node: Parser.SyntaxNode, ctx: RenderContext): string {
  const parts = node.namedChildren.map((child) =>
    child.type === "paragraph"
      ? paragraphContent(child, ctx)
      : blockHtml(child, ctx),
  );

  return `<li>${parts.filter((part) => part !== "").join("\n")}</li>`;
}

function listHtml(node: Parser.SyntaxNode, ctx: RenderContext): string {
  const tag = isOrderedList(node) ? "ol" : "ul";

  return `<${tag}>${blocksHtml(node.namedChildren, ctx)}</${tag}>`;
}

function isOrderedList(node: Parser.SyntaxNode): boolean {
  for (const child of node.namedChildren) {
    if (child.type !== "list_item") continue;

    const marker = child.namedChildren.find((item) =>
      item.type.startsWith("list_marker"),
    );

    return marker !== undefined && ORDERED_MARKERS.has(marker.type);
  }

  return false;
}

function fenceHtml(node: Parser.SyntaxNode, ctx: RenderContext): string {
  const content = firstOfType(node, "code_fence_content");
  const language = fenceLanguage(node);
  const className =
    language === undefined ? "" : ` class="language-${escapeHtml(language)}"`;
  const text =
    content === undefined ? "" : escapeHtml(codeText(content, ctx.source));

  return `<pre><code${className}>${text}</code></pre>`;
}

// A fence's code keeps its authored newlines; only a block's own markers, the
// `> ` of a quoted fence, come out.
function codeText(node: Parser.SyntaxNode, source: string): string {
  const text = nodeText(node, source);

  return slicedText(text, {
    span: { start: 0, end: text.length },
    excluded: continuationSpans(node),
  });
}

function fenceLanguage(node: Parser.SyntaxNode): string | undefined {
  const info = firstOfType(node, "info_string");
  if (info === undefined) return undefined;

  const language = firstOfType(info, "language");

  return language === undefined ? undefined : language.text;
}

function inlineHtml(node: Parser.SyntaxNode, ctx: RenderContext): string {
  const inline = ctx.inlines.get(node.startIndex);
  assertAtBuildtime(inline !== undefined);

  return inlineNodeHtml(inline.tree.rootNode, {
    source: inline.source,
    excluded: continuationSpans(node),
    references: ctx.references,
    linkContext: ctx.linkContext,
  });
}

function inlineChildrenHtml(
  node: Parser.SyntaxNode,
  ctx: InlineContext,
): string {
  const html: string[] = [];
  let cursor = node.startIndex;

  for (const child of node.children) {
    html.push(textHtml(ctx, { start: cursor, end: child.startIndex }));
    html.push(inlineNodeHtml(child, ctx));
    cursor = child.endIndex;
  }

  html.push(textHtml(ctx, { start: cursor, end: node.endIndex }));

  return html.join("");
}

function inlineNodeHtml(node: Parser.SyntaxNode, ctx: InlineContext): string {
  if (!node.isNamed) {
    return textHtml(ctx, { start: node.startIndex, end: node.endIndex });
  }

  switch (node.type) {
    case "inline":
      return inlineChildrenHtml(node, ctx);
    case "emphasis":
      return `<em>${inlineChildrenHtml(node, ctx)}</em>`;
    case "strong_emphasis":
      return `<strong>${inlineChildrenHtml(node, ctx)}</strong>`;
    case "strikethrough":
      return strikethroughHtml(node, ctx);
    case "code_span":
      return `<code>${inlineChildrenHtml(node, ctx)}</code>`;
    case "backslash_escape":
      return textHtml(ctx, { start: node.startIndex + 1, end: node.endIndex });
    case "hard_line_break":
      return "<br>";
    case "emphasis_delimiter":
    case "code_span_delimiter":
      return "";
    case "inline_link":
      return inlineLinkHtml(node, ctx);
    case "shortcut_link":
      return shortcutLinkHtml(node, ctx);
    case "uri_autolink":
      return autolinkHtml(node, ctx);
    default:
      throw new Error(`unhandled markdown node ${node.type}`);
  }
}

// `~~strike~~` parses as a strikethrough inside a strikethrough: one element
// per run of tildes, however many pairs the grammar nests.
function strikethroughHtml(
  node: Parser.SyntaxNode,
  ctx: InlineContext,
): string {
  const content = node.namedChildren.filter(
    (child) => child.type !== "emphasis_delimiter",
  );

  if (content.length === 1) {
    const inner = content[0];
    assertAtBuildtime(inner !== undefined);

    if (inner.type === "strikethrough") return strikethroughHtml(inner, ctx);
  }

  return `<del>${inlineChildrenHtml(node, ctx)}</del>`;
}

function inlineLinkHtml(node: Parser.SyntaxNode, ctx: InlineContext): string {
  const label = linkLabelHtml(firstOfType(node, "link_text"), ctx);
  const destination = firstOfType(node, "link_destination");

  return anchorHtml(label, linkDestinationTarget(destination, ctx));
}

function shortcutLinkHtml(node: Parser.SyntaxNode, ctx: InlineContext): string {
  const text = firstOfType(node, "link_text");
  const destination =
    text === undefined
      ? undefined
      : ctx.references.get(referenceKey(nodeText(text, ctx.source)));

  return anchorHtml(
    linkLabelHtml(text, ctx),
    destination === undefined
      ? undefined
      : linkTarget(destination, ctx.linkContext),
  );
}

function autolinkHtml(node: Parser.SyntaxNode, ctx: InlineContext): string {
  const destination = nodeText(node, ctx.source);
  const label = escapeHtml(destination.slice(1, -1));

  return anchorHtml(label, linkTarget(destination, ctx.linkContext));
}

function linkLabelHtml(
  node: Parser.SyntaxNode | undefined,
  ctx: InlineContext,
): string {
  return node === undefined ? "" : inlineChildrenHtml(node, ctx);
}

function linkDestinationTarget(
  destination: Parser.SyntaxNode | undefined,
  ctx: InlineContext,
): LinkTarget | undefined {
  if (destination === undefined) return undefined;

  return linkTarget(nodeText(destination, ctx.source), ctx.linkContext);
}

// A link the grid stamps no target on — an anchor-only link — is no link to a
// screen reader either: its label alone reads on.
function anchorHtml(label: string, target: LinkTarget | undefined): string {
  if (target === undefined) return label;

  const attributes = target.newTab ? ' target="_blank" rel="noopener"' : "";

  return `<a href="${escapeHtml(target.href)}"${attributes}>${label}</a>`;
}

function textHtml(ctx: InlineContext, span: TextSpan): string {
  const text = slicedText(ctx.source, { span, excluded: ctx.excluded });

  return escapeHtml(text.split("\n").join(" "));
}

// The spans of the block markers inside a node: a quote's `> `, a list item's
// indent. The inline grammar parses around them, so they read as nothing.
function continuationSpans(node: Parser.SyntaxNode): TextSpan[] {
  return node.namedChildren
    .filter((child) => child.type === "block_continuation")
    .map((child) => ({
      start: child.startIndex - node.startIndex,
      end: child.endIndex - node.startIndex,
    }));
}

interface SliceOptions {
  span: TextSpan;
  excluded: readonly TextSpan[];
}

function slicedText(source: string, options: SliceOptions): string {
  const parts: string[] = [];
  let cursor = options.span.start;

  for (const span of options.excluded) {
    if (span.end <= cursor || span.start >= options.span.end) continue;

    if (span.start > cursor) parts.push(source.slice(cursor, span.start));
    cursor = span.end;
  }

  if (cursor < options.span.end) {
    parts.push(source.slice(cursor, options.span.end));
  }

  return parts.join("");
}

function nodeText(node: Parser.SyntaxNode, source: string): string {
  return source.slice(node.startIndex, node.endIndex);
}

function inlinesByOffset(parse: MarkdownParse): Map<number, ParsedInline> {
  return new Map(parse.inlines.map((inline) => [inline.offset, inline]));
}

// The block tree's `[label]: destination` lines, which a shortcut link's label
// resolves against; the lines themselves render as nothing.
function referenceDestinations(parse: MarkdownParse): Map<string, string> {
  const references = new Map<string, string>();

  visit(parse.blockTree.rootNode, (node) => {
    if (node.type !== "link_reference_definition") return;

    const label = firstOfType(node, "link_label");
    const destination = firstOfType(node, "link_destination");
    if (label === undefined || destination === undefined) return;

    references.set(
      referenceKey(bracketless(nodeText(label, parse.source))),
      nodeText(destination, parse.source),
    );
  });

  return references;
}

function referenceKey(text: string): string {
  return text
    .toLowerCase()
    .split(" ")
    .filter((word) => word !== "")
    .join(" ");
}

function bracketless(text: string): string {
  if (!text.startsWith("[") || !text.endsWith("]")) return text;

  return text.slice(1, -1);
}

function firstOfType(
  node: Parser.SyntaxNode,
  type: string,
): Parser.SyntaxNode | undefined {
  return node.namedChildren.find((child) => child.type === type);
}

function findDescendant(
  node: Parser.SyntaxNode,
  matches: (child: Parser.SyntaxNode) => boolean,
): Parser.SyntaxNode | undefined {
  let found: Parser.SyntaxNode | undefined;

  visit(node, (child) => {
    if (found === undefined && matches(child)) found = child;
  });

  return found;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
