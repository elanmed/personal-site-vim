import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  documentFromParse,
  inlineSpans,
  parseMarkdown,
} from "#src/server/markdown.ts";
import { testLinkContext } from "#src/server/test-helpers.ts";
import type { MdCell, MdRow } from "#src/shared/types.ts";

const REL_PATH = "index.md";
const CONTEXT = testLinkContext(REL_PATH);

function linesOf(source: string): string[][] {
  return documentFromParse(parseMarkdown(source, CONTEXT)).lines.map((line) =>
    line.map((char) => char.ch),
  );
}

// Each MdRow as runs of `label[characters]`, so an expectation names the group
// or link target of every char in one literal.
function runsOf(
  line: MdRow,
  labelOf: (char: MdCell) => string | undefined,
): string {
  const runs: string[] = [];
  let label: string | undefined;
  let text = "";

  for (const char of line) {
    const next = labelOf(char);

    if (text !== "" && next !== label) {
      runs.push(`${label ?? "none"}[${text}]`);
      text = "";
    }

    label = next;
    text += char.ch;
  }

  if (text !== "") {
    runs.push(`${label ?? "none"}[${text}]`);
  }

  return runs.join(" ");
}

function linked(source: string, relPath: string): string[] {
  return documentFromParse(
    parseMarkdown(source, testLinkContext(relPath)),
  ).lines.map((line) => runsOf(line, (char) => char.link));
}

function painted(source: string): string[] {
  return documentFromParse(parseMarkdown(source, CONTEXT)).lines.map((line) =>
    runsOf(line, (char) => char.group),
  );
}

describe("#documentFromParse", () => {
  it("drops the trailing newline instead of adding an empty MdRow", () => {
    assert.deepEqual(linesOf("# Hi\n"), [["#", " ", "H", "i"]]);
  });

  it("drops trailing blank lines instead of adding empty MdRows", () => {
    assert.deepEqual(linesOf("# Hi\n\n"), [["#", " ", "H", "i"]]);
  });

  it("keeps an empty source line as an empty MdRow", () => {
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

  it("folds a hard-wrapped paragraph into one MdRow joined by a space", () => {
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

  describe("when highlighting ATX headings", () => {
    it("paints the marker punctuation.special and the content its level group", () => {
      assert.deepEqual(
        painted(
          "# One\n## Two\n### Three\n#### Four\n##### Five\n###### Six\n",
        ),
        [
          "punctuation.special[#] text[ ] markup.heading.1[One]",
          "punctuation.special[##] text[ ] markup.heading.2[Two]",
          "punctuation.special[###] text[ ] markup.heading.3[Three]",
          "punctuation.special[####] text[ ] markup.heading.4[Four]",
          "punctuation.special[#####] text[ ] markup.heading.5[Five]",
          "punctuation.special[######] text[ ] markup.heading.6[Six]",
        ],
      );
    });
  });

  describe("when highlighting setext headings", () => {
    it("paints the content its level group and the underline punctuation.special", () => {
      assert.deepEqual(painted("Title\n=====\n\nSub\n---\n"), [
        "markup.heading.1[Title]",
        "punctuation.special[=====]",
        "",
        "markup.heading.2[Sub]",
        "punctuation.special[---]",
      ]);
    });
  });

  describe("when highlighting prose", () => {
    it("paints paragraph text with the default text group", () => {
      assert.deepEqual(painted("Just prose.\n"), ["text[Just prose.]"]);
    });
  });

  describe("when highlighting emphasis", () => {
    it("paints strong and italic content with their delimiters punctuation.delimiter", () => {
      assert.deepEqual(painted("a **bold** and _it_ here\n"), [
        "text[a ] punctuation.delimiter[**] markup.strong[bold] punctuation.delimiter[**] text[ and ] punctuation.delimiter[_] markup.italic[it] punctuation.delimiter[_] text[ here]",
      ]);
    });

    it("paints the inner capture over the outer one", () => {
      assert.deepEqual(painted("**bold *nest* bold** and ***both***\n"), [
        "punctuation.delimiter[**] markup.strong[bold ] punctuation.delimiter[*] markup.italic[nest] punctuation.delimiter[*] markup.strong[ bold] punctuation.delimiter[**] text[ and ] punctuation.delimiter[***] markup.strong[both] punctuation.delimiter[***]",
      ]);
    });

    it("closes underscore emphasis whose delimiter follows a digit", () => {
      assert.deepEqual(painted("_November 8, 2022_\n"), [
        "punctuation.delimiter[_] markup.italic[November 8, 2022] punctuation.delimiter[_]",
      ]);
    });

    it("keeps an earlier paragraph's emphasis when a later paragraph has an unpaired delimiter", () => {
      assert.deepEqual(painted('*Nov eight*\n\nA "*" here.\n'), [
        "punctuation.delimiter[*] markup.italic[Nov eight] punctuation.delimiter[*]",
        "",
        'text[A "*" here.]',
      ]);
    });
  });

  describe("when highlighting inline code", () => {
    it("paints the content markup.raw and the backticks punctuation.delimiter", () => {
      assert.deepEqual(painted("see `code` here\n"), [
        "text[see ] punctuation.delimiter[`] markup.raw[code] punctuation.delimiter[`] text[ here]",
      ]);
    });
  });

  describe("when highlighting a link", () => {
    it("paints the brackets punctuation.delimiter, the label label and the destination url", () => {
      assert.deepEqual(painted('[lab](dest "title")\n'), [
        'punctuation.delimiter[[] markup.link.label[lab] punctuation.delimiter[](] markup.link.url[dest] text[ ] punctuation.delimiter["] text[title] punctuation.delimiter[")]',
      ]);
    });

    it("keeps the destination text when a digit sits before an underscore", () => {
      assert.deepEqual(linked("[x](https://example.com/a_1_b)\n", REL_PATH), [
        "https://example.com/a_1_b[[x](https://example.com/a_1_b)]",
      ]);
    });
  });

  describe("when a link's destination is a relative .md path", () => {
    it("stamps the resolved target on every char of the link span (§14.1)", () => {
      assert.deepEqual(linked("see [about](about.md) here\n", REL_PATH), [
        "none[see ] /about[[about](about.md)] none[ here]",
      ]);
    });

    it("resolves it from the source file's directory (§14.2)", () => {
      assert.deepEqual(linked("[up](../about.md)\n", "blog/post.md"), [
        "/about[[up](../about.md)]",
      ]);
    });

    it("stamps an angle-bracket destination's link span too (§14.1)", () => {
      assert.deepEqual(linked("[x](<about.md>)\n", REL_PATH), [
        "/about[[x](<about.md>)]",
      ]);
    });

    it("stamps the title chars inside the link span too (§14.1)", () => {
      assert.deepEqual(linked('[x](about.md "T")\n', REL_PATH), [
        '/about[[x](about.md "T")]',
      ]);
    });

    it("stamps a link in a list item over its shifted offsets (§14.1)", () => {
      assert.deepEqual(linked("- [about](about.md)\n", REL_PATH), [
        "none[- ] /about[[about](about.md)]",
      ]);
    });

    it("stamps a link in a blockquote over its shifted offsets (§14.1)", () => {
      assert.deepEqual(linked("> [about](about.md)\n", REL_PATH), [
        "none[> ] /about[[about](about.md)]",
      ]);
    });
  });

  it("keeps an http(s) link destination verbatim (§14.2)", () => {
    assert.deepEqual(linked("[docs](https://example.com)\n", REL_PATH), [
      "https://example.com[[docs](https://example.com)]",
    ]);
  });

  it("gives an anchor-only link no target (§14.2)", () => {
    assert.deepEqual(linked("[x](#section)\n", REL_PATH), [
      "none[[x](#section)]",
    ]);
  });

  describe("when highlighting lists", () => {
    it("paints the markers markup.list and the continuation indent punctuation.special", () => {
      assert.deepEqual(
        painted("- one\n  cont\n- two\n\n1. first\n2) second\n"),
        [
          "markup.list[- ] text[one ] punctuation.special[  ] text[cont]",
          "markup.list[- ] text[two]",
          "",
          "markup.list[1. ] text[first]",
          "markup.list[2) ] text[second]",
        ],
      );
    });
  });

  describe("when highlighting blockquotes", () => {
    it("paints the > chars markup.quote and the indentation punctuation.special", () => {
      assert.deepEqual(painted("> quote\n> more\n"), [
        "markup.quote[>] punctuation.special[ ] text[quote ] markup.quote[>] punctuation.special[ ] text[more]",
      ]);
    });

    it("paints nested quote markers one marker at a time", () => {
      assert.deepEqual(painted("> > deep\n"), [
        "markup.quote[>] punctuation.special[ ] markup.quote[>] punctuation.special[ ] text[deep]",
      ]);
    });
  });

  describe("when highlighting a fenced code block", () => {
    it("paints a ts fence's code groups over a text base", () => {
      assert.deepEqual(
        painted(
          '```ts\n// count\nconst n: number = 1;\nfunction f(x: string) {\n  return x + "s";\n}\n```\n',
        ),
        [
          "punctuation.delimiter[```] markup.raw[ts]",
          "comment[// count]",
          "keyword[const] text[ n: ] type[number] text[ ] operator[=] text[ ] constant.numeric[1] text[;]",
          "keyword[function] text[ ] function[f] punctuation.bracket[(] text[x: ] type[string] punctuation.bracket[)] text[ ] punctuation.bracket[{]",
          'text[  ] keyword[return] text[ x ] operator[+] text[ ] string["s"] text[;]',
          "punctuation.bracket[}]",
          "punctuation.delimiter[```]",
        ],
      );
    });

    it("paints a tsx fence's jsx element names as types", () => {
      assert.deepEqual(
        painted(
          '```tsx\n// count\nexport const C = () => <div className="x">{n + 1}</div>;\n```\n',
        ),
        [
          "punctuation.delimiter[```] markup.raw[tsx]",
          "comment[// count]",
          'keyword[export] text[ ] keyword[const] text[ ] function[C] text[ ] operator[=] text[ ] punctuation.bracket[()] text[ ] operator[=>] text[ ] operator[<] type[div] text[ className] operator[=] string["x"] operator[>] punctuation.bracket[{] text[n ] operator[+] text[ ] constant.numeric[1] punctuation.bracket[}] text[</] type[div] operator[>] text[;]',
          "punctuation.delimiter[```]",
        ],
      );
    });

    it("paints a js fence's code groups", () => {
      assert.deepEqual(painted("```js\nconst n = 1;\n```\n"), [
        "punctuation.delimiter[```] markup.raw[js]",
        "keyword[const] text[ n ] operator[=] text[ ] constant.numeric[1] text[;]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("highlights a fence whose info string carries more than the language", () => {
      assert.deepEqual(painted('```ts title="x"\nconst a = 1;\n```\n'), [
        'punctuation.delimiter[```] markup.raw[ts title="x"]',
        "keyword[const] text[ a ] operator[=] text[ ] constant.numeric[1] text[;]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("highlights a fence whose alias is in another case", () => {
      assert.deepEqual(painted("```TS\nconst a = 1;\n```\n"), [
        "punctuation.delimiter[```] markup.raw[TS]",
        "keyword[const] text[ a ] operator[=] text[ ] constant.numeric[1] text[;]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("degrades to partly-coloured code when the fence has a syntax error", () => {
      assert.deepEqual(painted("```ts\nconst a = 1;\n@@@\n```\n"), [
        "punctuation.delimiter[```] markup.raw[ts]",
        "keyword[const] text[ a ] operator[=] text[ ] constant.numeric[1] text[;]",
        "text[@@@]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("leaves an unlabelled fence wholly markup.raw", () => {
      assert.deepEqual(painted("```\nconst a = 1;\n```\n"), [
        "punctuation.delimiter[```]",
        "markup.raw[const a = 1;]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("leaves an unknown language wholly markup.raw", () => {
      assert.deepEqual(painted("```vim\nlet g:x = 1\n```\n"), [
        "punctuation.delimiter[```] markup.raw[vim]",
        "markup.raw[let g:x = 1]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("paints a json fence's code groups over a text base", () => {
      assert.deepEqual(
        painted(
          '```json\n// snippet\n{"a": 1, "b": [true, false, null]}\n```\n',
        ),
        [
          "punctuation.delimiter[```] markup.raw[json]",
          "comment[// snippet]",
          'punctuation.bracket[{] string["a"] text[: ] constant.numeric[1] text[, ] string["b"] text[: ] punctuation.bracket[[] keyword[true] text[, ] keyword[false] text[, ] keyword[null] punctuation.bracket[]}]',
          "punctuation.delimiter[```]",
        ],
      );
    });

    it("paints an html fence's code groups over a text base", () => {
      assert.deepEqual(
        painted(
          '```html\n<!-- c -->\n<div class="x">\n  <p id=main>hi</p>\n  <br/>\n</div>\n```\n',
        ),
        [
          "punctuation.delimiter[```] markup.raw[html]",
          "comment[<!-- c -->]",
          'punctuation.bracket[<] type[div] text[ ] function[class] operator[=] string["x"] punctuation.bracket[>]',
          "text[  ] punctuation.bracket[<] type[p] text[ ] function[id] operator[=] string[main] punctuation.bracket[>] text[hi] punctuation.bracket[</] type[p] punctuation.bracket[>]",
          "text[  ] punctuation.bracket[<] type[br] punctuation.bracket[/>]",
          "punctuation.bracket[</] type[div] punctuation.bracket[>]",
          "punctuation.delimiter[```]",
        ],
      );
    });

    it("paints a lua fence's code groups over a text base", () => {
      assert.deepEqual(
        painted(
          '```lua\n-- count\nlocal n = 1\nfunction f(x)\n  return x + "s"\nend\n```\n',
        ),
        [
          "punctuation.delimiter[```] markup.raw[lua]",
          "comment[-- count]",
          "keyword[local] text[ n ] operator[=] text[ ] constant.numeric[1]",
          "keyword[function] text[ ] function[f] punctuation.bracket[(] text[x] punctuation.bracket[)]",
          'text[  ] keyword[return] text[ x ] operator[+] text[ ] string["s"]',
          "keyword[end]",
          "punctuation.delimiter[```]",
        ],
      );
    });

    it("paints lua word operators as keywords", () => {
      assert.deepEqual(painted("```lua\nlocal a = b and not c or d\n```\n"), [
        "punctuation.delimiter[```] markup.raw[lua]",
        "keyword[local] text[ a ] operator[=] text[ b ] keyword[and] text[ ] keyword[not] text[ c ] keyword[or] text[ d]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("paints a bash fence's code groups over a text base", () => {
      assert.deepEqual(
        painted(
          '```bash\n# count\nfor i in 1 2; do\n  echo "hi" | grep x\ndone\n```\n',
        ),
        [
          "punctuation.delimiter[```] markup.raw[bash]",
          "comment[# count]",
          "keyword[for] text[ i ] keyword[in] text[ ] constant.numeric[1] text[ ] constant.numeric[2] text[; ] keyword[do]",
          'text[  ] function[echo] text[ ] string["hi"] text[ ] operator[|] text[ ] function[grep] text[ x]',
          "keyword[done]",
          "punctuation.delimiter[```]",
        ],
      );
    });

    it("paints a bash function definition and its raw and ansi-c strings", () => {
      assert.deepEqual(painted("```bash\ng() { echo 'r' $'a'; }\n```\n"), [
        "punctuation.delimiter[```] markup.raw[bash]",
        "function[g] punctuation.bracket[()] text[ ] punctuation.bracket[{] text[ ] function[echo] text[ ] string['r'] text[ ] string[$'a'] text[; ] punctuation.bracket[}]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("paints a bash heredoc's body as a string and leaves the markers text", () => {
      assert.deepEqual(painted("```bash\ncat <<EOF\nhello\nEOF\n```\n"), [
        "punctuation.delimiter[```] markup.raw[bash]",
        "function[cat] text[ ] operator[<<] text[EOF]",
        "string[hello]",
        "text[EOF]",
        "punctuation.delimiter[```]",
      ]);
    });

    it("keeps a bash string's expansion sigil inside the string", () => {
      assert.deepEqual(painted('```bash\necho "$USER"\n```\n'), [
        "punctuation.delimiter[```] markup.raw[bash]",
        'function[echo] text[ ] string["$USER"]',
        "punctuation.delimiter[```]",
      ]);
    });

    it("highlights sh, shell and zsh fences as bash", () => {
      assert.deepEqual(
        ["sh", "shell", "zsh"].map((alias) =>
          painted("```" + alias + "\necho hi\n```\n"),
        ),
        [
          [
            "punctuation.delimiter[```] markup.raw[sh]",
            "function[echo] text[ hi]",
            "punctuation.delimiter[```]",
          ],
          [
            "punctuation.delimiter[```] markup.raw[shell]",
            "function[echo] text[ hi]",
            "punctuation.delimiter[```]",
          ],
          [
            "punctuation.delimiter[```] markup.raw[zsh]",
            "function[echo] text[ hi]",
            "punctuation.delimiter[```]",
          ],
        ],
      );
    });
  });

  describe("when a link label sits inside strong emphasis", () => {
    it("paints it markup.strong, keeps the ** punctuation.delimiter and leaves a plain link's label markup.link.label (§4.5)", () => {
      assert.deepEqual(painted("**[elanmed.dev](/)** · [blog](/blog)\n"), [
        "punctuation.delimiter[**[] markup.strong[elanmed.dev] punctuation.delimiter[](] markup.link.url[/] punctuation.delimiter[)**] text[ · ] punctuation.delimiter[[] markup.link.label[blog] punctuation.delimiter[](] markup.link.url[/blog] punctuation.delimiter[)]",
      ]);
    });
  });

  it("paints a thematic break's dashes punctuation.special (§4.4)", () => {
    assert.deepEqual(painted("above\n\n---\n\nbelow\n"), [
      "text[above]",
      "",
      "punctuation.special[---]",
      "",
      "text[below]",
    ]);
  });

  describe("when the source has out-of-scope constructs", () => {
    it("leaves tables, strikethrough and images in the text group", () => {
      assert.deepEqual(
        painted("| a | b |\n| - | - |\n\n~~gone~~ and ![alt](pic.png)\n"),
        [
          "text[| a | b |]",
          "text[| - | - |]",
          "",
          "text[~~gone~~ and ![alt](pic.png)]",
        ],
      );
    });

    it("leaves raw HTML, autolinks, entities and reference links in text", () => {
      assert.deepEqual(
        painted("<div>raw</div>\n\n<https://x.com> &amp; &#35;\n\n[ref][x]\n"),
        [
          "text[<div>raw</div>]",
          "",
          "text[<https://x.com> &amp; &#35;]",
          "",
          "text[[ref][x]]",
        ],
      );
    });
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

describe("#parseMarkdown", () => {
  it("throws naming the line when the source contains a tab", () => {
    assert.throws(
      () => parseMarkdown("one\n\n- \titem\n", CONTEXT),
      new RegExp("source contains a tab on line 3"),
    );
  });
});
