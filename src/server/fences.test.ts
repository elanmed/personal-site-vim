import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fenceLanguage } from "#src/server/fences.ts";
import { codeHighlights } from "#src/server/queries/code-highlights.ts";

describe("#fenceLanguage", () => {
  it("maps every alias in the spec to its grammar", () => {
    assert.deepEqual(
      [
        "ts",
        "typescript",
        "tsx",
        "js",
        "javascript",
        "jsx",
        "lua",
        "bash",
        "sh",
        "shell",
        "zsh",
        "json",
        "html",
      ].map(fenceLanguage),
      [
        "typescript",
        "typescript",
        "tsx",
        "javascript",
        "javascript",
        "javascript",
        "lua",
        "bash",
        "bash",
        "bash",
        "bash",
        "json",
        "html",
      ],
    );
  });

  it("matches the alias in any case", () => {
    assert.deepEqual(
      ["TS", "TypeScript", "TSX", "JavaScript", "JSX"].map(fenceLanguage),
      ["typescript", "typescript", "tsx", "javascript", "javascript"],
    );
  });

  it("reads only the first word of the info string", () => {
    assert.deepEqual(
      ['ts title="x"', "tsx  extra words", "  js  "].map(fenceLanguage),
      ["typescript", "tsx", "javascript"],
    );
  });

  it("gives no grammar for an absent, blank or unknown language", () => {
    assert.deepEqual(
      ["", "   ", "vim", "txt", "constructor"].map(fenceLanguage),
      [undefined, undefined, undefined, undefined, undefined],
    );
  });
});

function isCaptureChar(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || ch === ".";
}

function captureName(part: string): string {
  const chars: string[] = [];

  for (const ch of part) {
    if (!isCaptureChar(ch)) break;

    chars.push(ch);
  }

  return chars.join("");
}

function captureNames(source: string): string[] {
  return source.split("@").slice(1).map(captureName);
}

describe("#codeHighlights", () => {
  it("emits only the eight code group names", () => {
    const names = Object.values(codeHighlights).flatMap(captureNames);

    assert.deepEqual([...new Set(names)].sort(), [
      "comment",
      "constant.numeric",
      "function",
      "keyword",
      "operator",
      "punctuation.bracket",
      "string",
      "type",
    ]);
  });
});
