import Lua from "@tree-sitter-grammars/tree-sitter-lua";
import Bash from "tree-sitter-bash";
import Html from "tree-sitter-html";
import JavaScript from "tree-sitter-javascript";
import Json from "tree-sitter-json";
import TypeScript from "tree-sitter-typescript";
import Parser, { Query } from "tree-sitter";
import {
  type HighlightCapture,
  captures,
  visit,
} from "#src/server/highlights.ts";
import { codeHighlights } from "#src/server/queries/code-highlights.ts";

export type FenceGrammar =
  "typescript" | "tsx" | "javascript" | "lua" | "bash" | "json" | "html";

const aliases = new Map<string, FenceGrammar>([
  ["ts", "typescript"],
  ["typescript", "typescript"],
  ["tsx", "tsx"],
  ["js", "javascript"],
  ["javascript", "javascript"],
  ["jsx", "javascript"],
  ["lua", "lua"],
  ["bash", "bash"],
  ["sh", "bash"],
  ["shell", "bash"],
  ["zsh", "bash"],
  ["json", "json"],
  ["html", "html"],
]);

// The first word of the fence's info string, lower-cased, looked up in the
// alias map.
export function fenceLanguage(infoString: string): FenceGrammar | undefined {
  const word = infoString
    .trim()
    .split(" ")
    .find((part) => part !== "");

  return word === undefined ? undefined : aliases.get(word.toLowerCase());
}

interface CodeGrammar {
  parser: Parser;
  query: Query;
}

function codeGrammarFor(
  language: Parser.Language,
  source: string,
): CodeGrammar {
  const parser = new Parser();
  parser.setLanguage(language);

  return { parser, query: new Query(language, source) };
}

const codeGrammars = new Map<FenceGrammar, CodeGrammar>([
  [
    "typescript",
    codeGrammarFor(TypeScript.typescript, codeHighlights.typescript),
  ],
  ["tsx", codeGrammarFor(TypeScript.tsx, codeHighlights.tsx)],
  ["javascript", codeGrammarFor(JavaScript, codeHighlights.javascript)],
  ["lua", codeGrammarFor(Lua, codeHighlights.lua)],
  ["bash", codeGrammarFor(Bash, codeHighlights.bash)],
  ["json", codeGrammarFor(Json, codeHighlights.json)],
  ["html", codeGrammarFor(Html, codeHighlights.html)],
]);

// The third paint pass: each highlighted fence's content gets a `text` base
// capture, then its grammar's captures on top. The base is pattern -1 so it
// sorts before every query pattern when a token spans the whole content.
export function codeCaptures(tree: Parser.Tree): HighlightCapture[] {
  const result: HighlightCapture[] = [];

  visit(tree.rootNode, (node) => {
    if (node.type !== "fenced_code_block") return;

    const content = childOf(node, "code_fence_content");
    if (content === undefined) return;

    const grammar = grammarOf(node);
    if (grammar === undefined) return;

    const start = content.startIndex;
    const end = content.endIndex;

    result.push({ group: "text", pattern: -1, start, end });

    for (const capture of captures(
      grammar.parser.parse(content.text).rootNode,
      grammar.query,
    )) {
      result.push({
        group: capture.group,
        pattern: capture.pattern,
        start: capture.start + start,
        end: capture.end + start,
      });
    }
  });

  return result;
}

function grammarOf(fence: Parser.SyntaxNode): CodeGrammar | undefined {
  const info = childOf(fence, "info_string");
  if (info === undefined) return undefined;

  const language = fenceLanguage(info.text);
  if (language === undefined) return undefined;

  return codeGrammars.get(language);
}

function childOf(
  node: Parser.SyntaxNode,
  type: string,
): Parser.SyntaxNode | undefined {
  return node.namedChildren.find((child) => child.type === type);
}
