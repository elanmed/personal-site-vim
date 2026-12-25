import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { negotiatedHeaders, noCacheHeaders } from "#src/server/headers.ts";

describe("#noCacheHeaders", () => {
  it("returns the content type and no-cache", () => {
    assert.deepEqual(noCacheHeaders("text/plain; charset=utf-8"), {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-cache",
    });
  });
});

describe("#negotiatedHeaders", () => {
  it("adds Vary: Accept to the no-cache headers", () => {
    assert.deepEqual(negotiatedHeaders("text/html; charset=utf-8"), {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      vary: "Accept",
    });
  });
});
