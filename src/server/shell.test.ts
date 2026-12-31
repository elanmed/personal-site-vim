import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { DIST_DIR } from "#src/server/paths.ts";
import {
  readShell,
  renderNotFoundShell,
  renderShell,
} from "#src/server/shell.ts";
import {
  setupTestContext,
  testFs,
  testPage,
  testScreenReaderDocument,
  testShell,
} from "#src/server/test-helpers.ts";
import { groupNameSchema } from "#src/shared/schema.ts";

describe("#renderShell", () => {
  it("fills the title, description, noscript blocks, screen-reader document and page data into the shell", () => {
    const html = renderShell(testShell, {
      title: "Personal site",
      description: "A site",
      markdownUrl: "/markdown/index.md",
      page: testPage,
      screenReaderDocument: testScreenReaderDocument,
    });

    assert.equal(
      html,
      `<!doctype html>
<html lang="en">
  <head>
    <title>Personal site</title>
    <meta name="description" content="A site"/><noscript><meta http-equiv="refresh" content="0; url=/markdown/index.md"/></noscript><script type="application/json" id="page-data">{"title":"Personal site","description":"A site","lines":[[{"ch":"#","group":"text"}]]}</script>
  </head>
  <body>
    <main class="screen-reader-document"><h1>Personal site</h1></main><noscript><a href="/markdown/index.md">This page in markdown</a></noscript>
  </body>
</html>
`,
    );
  });

  it("puts the screen-reader document's main at the body marker, ahead of the grid's mount point", () => {
    const html = renderShell(BODY_SHELL, {
      title: "Personal site",
      description: "A site",
      markdownUrl: "/markdown/index.md",
      page: testPage,
      screenReaderDocument: testScreenReaderDocument,
    });

    assert.equal(
      html,
      `<!doctype html>
<html lang="en">
  <head>
    <title>Personal site</title>
    <meta name="description" content="A site"/><noscript><meta http-equiv="refresh" content="0; url=/markdown/index.md"/></noscript><script type="application/json" id="page-data">{"title":"Personal site","description":"A site","lines":[[{"ch":"#","group":"text"}]]}</script>
  </head>
  <body>
    <main class="screen-reader-document"><h1>Personal site</h1></main><noscript><a href="/markdown/index.md">This page in markdown</a></noscript>
    <div id="root"></div>
  </body>
</html>
`,
    );
  });

  it("escapes < in the page data so the script tag cannot close early", () => {
    const html = renderShell(testShell, {
      title: "Personal site",
      description: "A site",
      markdownUrl: "/markdown/index.md",
      page: {
        title: "Personal site",
        description: "A site",
        lines: [[{ ch: "<", group: "text" }]],
      },
      screenReaderDocument: testScreenReaderDocument,
    });

    const data =
      /<script type="application\/json" id="page-data">(.*?)<\/script>/.exec(
        html,
      );

    assert.ok(data !== null);
    assert.ok(data[1] !== undefined);
    assert.deepEqual(JSON.parse(data[1]), {
      title: "Personal site",
      description: "A site",
      lines: [[{ ch: "<", group: "text" }]],
    });
  });

  it("escapes html in the title and the description", () => {
    const html = renderShell(testShell, {
      title: '<b>bold</b> & "quoted"',
      description: "<b>tag</b>",
      markdownUrl: "/markdown/index.md",
      page: testPage,
      screenReaderDocument: testScreenReaderDocument,
    });

    assert.match(
      html,
      new RegExp('<title>&lt;b&gt;bold&lt;/b&gt; &amp; \\"quoted\\"</title>'),
    );
    assert.match(
      html,
      new RegExp('<meta name="description" content="&lt;b&gt;tag&lt;/b&gt;"/>'),
    );
  });
});

// The body half of the page shell, copied from index.html.
const BODY_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <!--page-title-->
    <!--page-head-->
  </head>
  <body>
    <!--page-body-->
    <div id="root"></div>
  </body>
</html>
`;

describe("#renderNotFoundShell", () => {
  it("drops the title, head and body fill lines (§8.2)", () => {
    assert.equal(
      renderNotFoundShell(testShell),
      `<!doctype html>
<html lang="en">
  <head>
  </head>
  <body>
  </body>
</html>
`,
    );
  });

  it("leaves no main where the body marker was, since the 404 page has no screen-reader document", () => {
    assert.equal(
      renderNotFoundShell(BODY_SHELL),
      `<!doctype html>
<html lang="en">
  <head>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`,
    );
  });
});

// Groups that style a cell without colour: strong and italic set weight and
// slant, and the cursor is painted by the cursor rule, not per group.
const NON_COLOR_GROUPS = ["Cursor", "markup.strong", "markup.italic"];

const CODE_GROUPS = [
  "keyword",
  "string",
  "comment",
  "constant.numeric",
  "function",
  "type",
  "operator",
  "punctuation.bracket",
];

// The theme half of the page shell, copied from index.html.
const THEME_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <style>
      [data-theme="dark"] {
        --text: #c5c8c6;
        --text-bg: #1d1f21;
        --markup\\.heading\\.1: #de935f;
        --markup\\.heading\\.2: #f0c674;
        --markup\\.heading\\.3: #b5bd68;
        --markup\\.heading\\.4: #8abeb7;
        --markup\\.heading\\.5: #81a2be;
        --markup\\.heading\\.6: #a3685a;
        --markup\\.raw: #b5bd68;
        --punctuation\\.delimiter: #a3685a;
        --punctuation\\.special: #969896;
        --markup\\.quote: #969896;
        --markup\\.list: #81a2be;
        --markup\\.link\\.label: #f0c674;
        --markup\\.link\\.url: #8abeb7;
        --keyword: #b294bb;
        --string: #b5bd68;
        --comment: #969896;
        --constant\\.numeric: #de935f;
        --function: #f0c674;
        --type: #8abeb7;
        --operator: #81a2be;
        --punctuation\\.bracket: #a3685a;
        --Cursor: #1d1f21;
        --Cursor-bg: #c5c8c6;
        --StatusLine: #c5c8c6;
        --StatusLine-bg: #282a2e;
        --lineNr: #969896;
        --lineNr-bg: #282a2e;
        --find-warn: #f0c674;
        --find-error: #cc6666;
        --progress: #f0c674;
        --cursorLine-bg: #282a2e;
      }
      [data-theme="light"] {
        --text: #373b41;
        --text-bg: #f5f5f5;
        --markup\\.heading\\.1: #f5871f;
        --markup\\.heading\\.2: #eab700;
        --markup\\.heading\\.3: #718c00;
        --markup\\.heading\\.4: #3e999f;
        --markup\\.heading\\.5: #4271ae;
        --markup\\.heading\\.6: #a3685a;
        --markup\\.raw: #718c00;
        --punctuation\\.delimiter: #a3685a;
        --punctuation\\.special: #b4b7b4;
        --markup\\.quote: #b4b7b4;
        --markup\\.list: #4271ae;
        --markup\\.link\\.label: #eab700;
        --markup\\.link\\.url: #3e999f;
        --keyword: #8959a8;
        --string: #718c00;
        --comment: #8e908c;
        --constant\\.numeric: #f5871f;
        --function: #eab700;
        --type: #3e999f;
        --operator: #4271ae;
        --punctuation\\.bracket: #a3685a;
        --Cursor: #ffffff;
        --Cursor-bg: #373b41;
        --StatusLine: #373b41;
        --StatusLine-bg: #e0e0e0;
        --lineNr: #b4b7b4;
        --lineNr-bg: #e0e0e0;
        --find-warn: #eab700;
        --find-error: #c82829;
        --progress: #eab700;
        --cursorLine-bg: #e0e0e0;
      }
      body {
        margin: 0;
        font-size: 20px;
        background: var(--text-bg);
        color: var(--text);
      }
      [data-group="text"] {
        color: var(--text);
      }
      [data-group="markup.heading.1"] {
        color: var(--markup\\.heading\\.1);
      }
      [data-group="markup.heading.2"] {
        color: var(--markup\\.heading\\.2);
      }
      [data-group="markup.heading.3"] {
        color: var(--markup\\.heading\\.3);
      }
      [data-group="markup.heading.4"] {
        color: var(--markup\\.heading\\.4);
      }
      [data-group="markup.heading.5"] {
        color: var(--markup\\.heading\\.5);
      }
      [data-group="markup.heading.6"] {
        color: var(--markup\\.heading\\.6);
      }
      [data-group="markup.strong"] {
        font-weight: 700;
      }
      [data-group="markup.italic"] {
        font-style: italic;
      }
      [data-group="markup.raw"] {
        color: var(--markup\\.raw);
      }
      [data-group="punctuation.delimiter"] {
        color: var(--punctuation\\.delimiter);
      }
      [data-group="punctuation.special"] {
        color: var(--punctuation\\.special);
      }
      [data-group="markup.quote"] {
        color: var(--markup\\.quote);
      }
      [data-group="markup.list"] {
        color: var(--markup\\.list);
      }
      [data-group="markup.link.label"] {
        color: var(--markup\\.link\\.label);
      }
      [data-group="markup.link.url"] {
        color: var(--markup\\.link\\.url);
      }
      [data-group="keyword"] {
        color: var(--keyword);
      }
      [data-group="string"] {
        color: var(--string);
      }
      [data-group="comment"] {
        color: var(--comment);
      }
      [data-group="constant.numeric"] {
        color: var(--constant\\.numeric);
      }
      [data-group="function"] {
        color: var(--function);
      }
      [data-group="type"] {
        color: var(--type);
      }
      [data-group="operator"] {
        color: var(--operator);
      }
      [data-group="punctuation.bracket"] {
        color: var(--punctuation\\.bracket);
      }
      [data-group="StatusLine"] {
        color: var(--StatusLine);
        background: var(--StatusLine-bg);
      }
    </style>
  </head>
  <body></body>
</html>
`;

interface CssBlock {
  selector: string;
  declarations: string[];
}

function cssBlocks(shell: string): CssBlock[] {
  const lines = shell.split("\n").map((line) => line.trim());
  const start = lines.indexOf("<style>");
  const end = lines.indexOf("</style>");

  assert.ok(start !== -1 && end !== -1);

  const blocks: CssBlock[] = [];
  const open: CssBlock[] = [];

  for (const line of lines.slice(start + 1, end)) {
    if (line.endsWith("{")) {
      const block: CssBlock = {
        selector: line.slice(0, -1).trim(),
        declarations: [],
      };

      open.push(block);
      blocks.push(block);
      continue;
    }

    if (line === "}") {
      open.pop();
      continue;
    }

    const innermost = open.at(-1);

    if (innermost !== undefined) innermost.declarations.push(line);
  }

  return blocks;
}

function blockFor(blocks: CssBlock[], selector: string): CssBlock | undefined {
  return blocks.find((block) => block.selector === selector);
}

function withoutSemicolon(value: string): string {
  return value.endsWith(";") ? value.slice(0, -1) : value;
}

function colorVariable(block: CssBlock | undefined): string | undefined {
  const declaration = block?.declarations.find((line) =>
    line.startsWith("color:"),
  );

  if (declaration === undefined) return undefined;

  const ref = withoutSemicolon(declaration.slice("color:".length).trim());

  if (!ref.startsWith("var(") || !ref.endsWith(")")) return undefined;

  return ref.slice("var(".length, -1);
}

function paletteValues(
  blocks: CssBlock[],
  theme: string,
): Record<string, string> {
  const palette = blockFor(blocks, `[data-theme="${theme}"]`);
  const values: Record<string, string> = {};

  if (palette === undefined) return values;

  for (const declaration of palette.declarations) {
    if (!declaration.startsWith("--")) continue;

    const at = declaration.indexOf(":");

    values[declaration.slice(0, at)] = withoutSemicolon(
      declaration.slice(at + 1).trim(),
    );
  }

  return values;
}

interface PaletteLookup {
  blocks: CssBlock[];
  values: Record<string, string>;
}

function groupColor(group: string, lookup: PaletteLookup): string | undefined {
  const variable = colorVariable(
    blockFor(lookup.blocks, `[data-group="${group}"]`),
  );

  return variable === undefined ? undefined : lookup.values[variable];
}

function themeGaps(shell: string): string[] {
  const blocks = cssBlocks(shell);
  const gaps: string[] = [];

  for (const group of groupNameSchema.options) {
    if (NON_COLOR_GROUPS.includes(group)) continue;

    const variable = colorVariable(blockFor(blocks, `[data-group="${group}"]`));

    if (variable === undefined) {
      gaps.push(`${group}: no colour declaration`);
      continue;
    }

    for (const theme of ["dark", "light"]) {
      if (!Object.keys(paletteValues(blocks, theme)).includes(variable)) {
        gaps.push(`${group}: the ${theme} palette defines no ${variable}`);
      }
    }
  }

  return gaps;
}

function withoutRule(shell: string, selector: string): string {
  const kept: string[] = [];
  let dropped = false;

  for (const line of shell.split("\n")) {
    const trimmed = line.trim();

    if (trimmed === `${selector} {`) {
      dropped = true;
      continue;
    }

    if (!dropped) {
      kept.push(line);
      continue;
    }

    if (trimmed === "}") dropped = false;
  }

  return kept.join("\n");
}

function droppingLines(shell: string, needles: string[]): string {
  return shell
    .split("\n")
    .filter((line) => !needles.some((needle) => line.includes(needle)))
    .join("\n");
}

function seedShell(shell: string): void {
  testFs._files.set(join(DIST_DIR, "index.html"), shell);
}

describe("#readShell", () => {
  beforeEach(() => {
    setupTestContext();
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("gives every Highlight group a colour that both palettes define", () => {
    seedShell(THEME_SHELL);

    assert.deepEqual(themeGaps(readShell()), []);
  });

  it("pins the eight code groups' hexes in both palettes", () => {
    seedShell(THEME_SHELL);
    const blocks = cssBlocks(readShell());
    const dark = paletteValues(blocks, "dark");
    const light = paletteValues(blocks, "light");

    assert.deepEqual(
      CODE_GROUPS.map((group) => [
        group,
        groupColor(group, { blocks, values: dark }),
        groupColor(group, { blocks, values: light }),
      ]),
      [
        ["keyword", "#b294bb", "#8959a8"],
        ["string", "#b5bd68", "#718c00"],
        ["comment", "#969896", "#8e908c"],
        ["constant.numeric", "#de935f", "#f5871f"],
        ["function", "#f0c674", "#eab700"],
        ["type", "#8abeb7", "#3e999f"],
        ["operator", "#81a2be", "#4271ae"],
        ["punctuation.bracket", "#a3685a", "#a3685a"],
      ],
    );
  });

  it("reports markup.raw when the shell has no rule for it", () => {
    seedShell(withoutRule(THEME_SHELL, '[data-group="markup.raw"]'));

    assert.deepEqual(themeGaps(readShell()), [
      "markup.raw: no colour declaration",
    ]);
  });

  it("reports markup.raw when a palette defines no variable for it", () => {
    seedShell(droppingLines(THEME_SHELL, ["--markup\\.raw: #b5bd68;"]));

    assert.deepEqual(themeGaps(readShell()), [
      "markup.raw: the dark palette defines no --markup\\.raw",
    ]);
  });
});
