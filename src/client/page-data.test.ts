import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePageData } from "#src/client/page-data.ts";

const PAGE_JSON =
  '{"title":"Personal site","description":"A site","lines":[[{"ch":"#","group":"text"}]]}';

describe("#parsePageData", () => {
  it("returns not-found when there is no page data", () => {
    assert.deepEqual(parsePageData(null), { kind: "not-found" });
  });

  it("returns invalid when the page data is not JSON", () => {
    assert.deepEqual(parsePageData("{"), { kind: "invalid" });
  });

  it("returns invalid when the page data fails the schema", () => {
    assert.deepEqual(parsePageData('{"title":"Personal site"}'), {
      kind: "invalid",
    });
  });

  it("returns the parsed page when the page data is valid", () => {
    assert.deepEqual(parsePageData(PAGE_JSON), {
      kind: "page",
      page: {
        title: "Personal site",
        description: "A site",
        lines: [[{ ch: "#", group: "text" }]],
      },
    });
  });
});
