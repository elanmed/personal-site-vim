import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderShell } from "#src/shell.ts";
import type { Page } from "#src/types.ts";

const shell = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <!--page-title-->
    <!--page-head-->
  </head>
  <body>
    <!--page-body-->
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>
`;

const page: Page = {
  title: "Personal site",
  description: "A site",
  lines: [[{ ch: "#", group: "text" }]],
};

describe("#renderShell", () => {
  it("fills the title, description, noscript blocks and page data into the shell", () => {
    const html = renderShell(shell, {
      title: "Personal site",
      description: "A site",
      markdownUrl: "/markdown/index.md",
      page,
    });

    assert.equal(
      html,
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Personal site</title>
    <meta name="description" content="A site"/><noscript><meta http-equiv="refresh" content="0; url=/markdown/index.md"/></noscript><script type="application/json" id="page-data">{"title":"Personal site","description":"A site","lines":[[{"ch":"#","group":"text"}]]}</script>
  </head>
  <body>
    <noscript><a href="/markdown/index.md">This page in markdown</a></noscript>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body>
</html>
`,
    );
  });

  it("escapes < in the page data so the script tag cannot close early", () => {
    const html = renderShell(shell, {
      title: "Personal site",
      description: "A site",
      markdownUrl: "/markdown/index.md",
      page: { ...page, lines: [[{ ch: "<", group: "text" }]] },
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
    const html = renderShell(shell, {
      title: '<b>bold</b> & "quoted"',
      description: "<b>tag</b>",
      markdownUrl: "/markdown/index.md",
      page,
    });

    assert.match(
      html,
      new RegExp(
        "<title>&lt;b&gt;bold&lt;/b&gt; &amp; &quot;quoted&quot;</title>",
      ),
    );
    assert.match(
      html,
      new RegExp('<meta name="description" content="&lt;b&gt;tag&lt;/b&gt;"/>'),
    );
  });
});
