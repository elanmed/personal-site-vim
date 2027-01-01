import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { makeNotFoundHandler } from "#src/server/not-found.ts";
import {
  StubResponse,
  makeContext,
  testShell,
} from "#src/server/test-helpers.ts";

const notFoundShell = `<!doctype html>
<html lang="en">
  <head>
  </head>
  <body>
    <noscript><main>not found</main></noscript>
  </body>
</html>
`;

describe("#makeNotFoundHandler", () => {
  it("answers a browser with the shell and no page data (§8.2)", () => {
    const res = new StubResponse();

    makeNotFoundHandler(testShell)(
      makeContext(res, { file: "", accept: "text/html,application/xhtml+xml" }),
    );

    assert.equal(res.status, 404);
    assert.deepEqual(res.headers, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, notFoundShell);
  });

  it("answers a request with no accept header with the shell (§8.2)", () => {
    const res = new StubResponse();

    makeNotFoundHandler(testShell)(makeContext(res, { file: "" }));

    assert.deepEqual(res.headers, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, notFoundShell);
  });

  it("answers a markdown client with plain not found (§8.2)", () => {
    const res = new StubResponse();

    makeNotFoundHandler(testShell)(
      makeContext(res, { file: "", accept: "text/markdown" }),
    );

    assert.equal(res.status, 404);
    assert.deepEqual(res.headers, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
    assert.equal(res.body, "not found");
  });
});
