import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderNotFoundShell, renderShell } from "#src/server/shell.ts";
import { testPage, testShell } from "#src/server/test-helpers.ts";

describe("#renderShell", () => {
  it("fills the title, description, noscript blocks and page data into the shell", () => {
    const html = renderShell(testShell, {
      title: "Personal site",
      description: "A site",
      markdownUrl: "/markdown/index.md",
      page: testPage,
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
    <noscript><a href="/markdown/index.md">This page in markdown</a></noscript>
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
});
