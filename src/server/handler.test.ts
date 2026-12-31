import assert from "node:assert/strict";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { createRequestHandler } from "#src/server/handler.ts";
import { markdownUrlFor } from "#src/server/page-artifacts.ts";
import {
  ASSETS_DIR,
  BLOG_DIR,
  DIST_DIR,
  MARKDOWN_DIR,
  PAGES_DIR,
  SCREEN_READER_DIR,
} from "#src/server/paths.ts";
import {
  StubResponse,
  makeRequest,
  makeResponse,
  setupTestContext,
  testFs,
  testMarkdown,
  testPage,
  testScreenReaderDocument,
  testShell,
} from "#src/server/test-helpers.ts";

const PAGE_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <title>Personal site</title>
    <meta name="description" content="A site"/><noscript><meta http-equiv="refresh" content="0; url=/markdown/index.md"/></noscript><script type="application/json" id="page-data">{"title":"Personal site","description":"A site","lines":[[{"ch":"#","group":"text"}]]}</script>
  </head>
  <body>
    <main class="screen-reader-document"><h1>Personal site</h1></main><noscript><a href="/markdown/index.md">This page in markdown</a></noscript>
  </body>
</html>
`;

const BLOG_SHELL = `<!doctype html>
<html lang="en">
  <head>
    <title>Personal site</title>
    <meta name="description" content="A site"/><noscript><meta http-equiv="refresh" content="0; url=/markdown/blog/post.md"/></noscript><script type="application/json" id="page-data">{"title":"Personal site","description":"A site","lines":[[{"ch":"#","group":"text"}]]}</script>
  </head>
  <body>
    <main class="screen-reader-document"><h1>Personal site</h1></main><noscript><a href="/markdown/blog/post.md">This page in markdown</a></noscript>
  </body>
</html>
`;

const NOT_FOUND_SHELL = `<!doctype html>
<html lang="en">
  <head>
  </head>
  <body>
  </body>
</html>
`;

async function request(url: string, accept?: string): Promise<StubResponse> {
  const res = new StubResponse();

  await createRequestHandler()(makeRequest({ url, accept }), makeResponse(res));

  return res;
}

beforeEach(() => {
  setupTestContext();
  testFs._files.set(join(DIST_DIR, "index.html"), testShell);
  testFs._files.set(join(DIST_DIR, "favicon.svg"), "<svg/>");
  testFs._files.set(join(DIST_DIR, "fonts/ComicMono.ttf"), "font-bytes");
  testFs._files.set(join(PAGES_DIR, "index.json"), JSON.stringify(testPage));
  testFs._files.set(
    join(PAGES_DIR, "blog/post.json"),
    JSON.stringify(testPage),
  );
  testFs._files.set(join(MARKDOWN_DIR, "index.md"), testMarkdown);
  testFs._files.set(join(MARKDOWN_DIR, "blog/post.md"), testMarkdown);
  testFs._files.set(
    join(SCREEN_READER_DIR, "index.html"),
    testScreenReaderDocument,
  );
  testFs._files.set(
    join(SCREEN_READER_DIR, "blog/post.html"),
    testScreenReaderDocument,
  );
  testFs._files.set(join(ASSETS_DIR, "app-abc123.js"), "console.log(1)");
  testFs._files.set(join(BLOG_DIR, "spiderman-2099.jpg"), "jpeg-bytes");
});

afterEach(() => {
  mock.restoreAll();
});

describe("#createRequestHandler", () => {
  it("serves the shell with the page head and page data (§9)", async () => {
    const res = await request("/", "text/html");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, PAGE_SHELL);
  });

  it("ignores the query string when matching a route (§8.1)", async () => {
    const res = await request("/blog/post?x=1");

    assert.equal(res.status, 200);
    assert.equal(res.body, BLOG_SHELL);
  });

  it("percent-decodes the pathname before matching (§8.1)", async () => {
    const res = await request("/blog%2Fpost");

    assert.equal(res.status, 200);
    assert.equal(res.body, BLOG_SHELL);
  });

  it("serves the untouched markdown to a client that asks for it (§8.3)", async () => {
    const res = await request("/blog/post", "text/markdown");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, testMarkdown);
  });

  it("redirects a trailing slash to the slashless form (§8.1)", async () => {
    for (const { url, location } of [
      { url: "/about/", location: "/about" },
      { url: "/blog/post/?x=1", location: "/blog/post" },
    ]) {
      const res = await request(url);

      assert.equal(res.status, 308);
      assert.deepEqual(res.headers, { location: location });
    }
  });

  it("answers an unknown path with the shell and no page data (§8.2)", async () => {
    const res = await request("/nope", "text/html");

    assert.equal(res.status, 404);
    assert.deepEqual(res.headers, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, NOT_FOUND_SHELL);
  });

  it("answers an unknown path to a markdown client with plain not found (§8.2)", async () => {
    const res = await request("/nope", "text/markdown");

    assert.equal(res.status, 404);
    assert.deepEqual(res.headers, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, "not found");
  });

  it("answers a malformed percent escape with the not-found page (§8.1–8.2)", async () => {
    const res = await request("/nope%zz");

    assert.equal(res.status, 404);
    assert.equal(res.body, NOT_FOUND_SHELL);
  });

  it("serves a raw markdown copy as plain text (§8.3)", async () => {
    const res = await request("/markdown/index.md");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
    });
    assert.equal(res.body, testMarkdown);
  });

  it("serves a page's markdown copy at the url the artifact module gives", async () => {
    const res = await request(markdownUrlFor("blog/post.json"));

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
    });
    assert.equal(res.body, testMarkdown);
  });

  it("follows the not-found rule for a missing markdown copy (§8.3)", async () => {
    const res = await request("/markdown/nope.md", "text/markdown");

    assert.equal(res.status, 404);
    assert.equal(res.body, "not found");
  });

  it("serves a hashed asset as immutable (§8.4)", async () => {
    const res = await request("/assets/app-abc123.js");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=31536000, immutable",
    });
    assert.equal(res.body, "console.log(1)");
  });

  it("answers a missing asset with the not-found page (§8.2)", async () => {
    const res = await request("/assets/nope.js");

    assert.equal(res.status, 404);
    assert.equal(res.body, NOT_FOUND_SHELL);
  });

  it("serves a copied blog image from the /blog/ static route", async () => {
    const res = await request("/blog/spiderman-2099.jpg");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, { "content-type": "image/jpeg" });
    assert.equal(res.body, "jpeg-bytes");
  });

  it("serves the grid font the shell declares (§9)", async () => {
    const res = await request("/fonts/ComicMono.ttf");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, { "content-type": "font/ttf" });
    assert.equal(res.body, "font-bytes");
  });

  it("serves the favicon the shell links (§9)", async () => {
    const res = await request("/favicon.svg");

    assert.equal(res.status, 200);
    assert.deepEqual(res.headers, { "content-type": "image/svg+xml" });
    assert.equal(res.body, "<svg/>");
  });

  it("500s a request with no url (§8.1)", async () => {
    const res = new StubResponse();

    await createRequestHandler()(
      makeRequest({ url: undefined }),
      makeResponse(res),
    );

    assert.equal(res.status, 500);
  });
});
