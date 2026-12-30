import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeStorage } from "#src/server/test-helpers.ts";
import {
  loadNoticeSeen,
  shouldShowNotice,
  storeNoticeSeen,
  storeNoticeSeenOnHomepage,
} from "#src/client/notice.ts";

describe("#storeNoticeSeen", () => {
  it("marks the notice seen under the noticeSeen key", () => {
    const storage = fakeStorage();

    storeNoticeSeen({ storage });

    assert.deepEqual(storage.writes, [["noticeSeen", "true"]]);
  });

  it("does not write again once the notice has been seen", () => {
    const storage = fakeStorage([["noticeSeen", "true"]]);

    storeNoticeSeen({ storage });

    assert.deepEqual(storage.writes, []);
  });
});

describe("#loadNoticeSeen", () => {
  it("reports a visit already seen when the flag is stored", () => {
    const storage = fakeStorage([["noticeSeen", "true"]]);

    assert.equal(loadNoticeSeen({ storage }), true);
  });

  it("reports a first visit when nothing is stored", () => {
    assert.equal(loadNoticeSeen({ storage: fakeStorage() }), false);
  });

  it("reports a first visit when the stored flag is not true", () => {
    const storage = fakeStorage([["noticeSeen", "yes"]]);

    assert.equal(loadNoticeSeen({ storage }), false);
  });
});

describe("#storeNoticeSeenOnHomepage", () => {
  it("marks the notice seen when loading the homepage", () => {
    const storage = fakeStorage();

    storeNoticeSeenOnHomepage({ storage, route: "/" });

    assert.deepEqual(storage.writes, [["noticeSeen", "true"]]);
  });

  it("does not write on another route", () => {
    const storage = fakeStorage();

    storeNoticeSeenOnHomepage({ storage, route: "/long" });

    assert.deepEqual(storage.writes, []);
  });
});

describe("#shouldShowNotice", () => {
  describe("when on the homepage", () => {
    it("does not show on a first visit", () => {
      assert.equal(
        shouldShowNotice({
          storage: fakeStorage(),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/",
        }),
        false,
      );
    });
  });

  describe("when on another route", () => {
    it("shows on a first visit with a fine pointer", () => {
      assert.equal(
        shouldShowNotice({
          storage: fakeStorage(),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/long",
        }),
        true,
      );
    });

    it("does not show once the flag is stored", () => {
      assert.equal(
        shouldShowNotice({
          storage: fakeStorage([["noticeSeen", "true"]]),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/long",
        }),
        false,
      );
    });

    it("does not show on a coarse pointer even on a first visit", () => {
      assert.equal(
        shouldShowNotice({
          storage: fakeStorage(),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": true }),
          route: "/long",
        }),
        false,
      );
    });
  });
});

function fakeMatchMedia(matchesByQuery: Record<string, boolean>) {
  return (query: string) => ({
    matches: matchesByQuery[query] === true,
  });
}
