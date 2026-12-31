import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeStorage, fakeVisitor } from "#src/server/test-helpers.ts";
import {
  shouldShowNotice,
  storeNoticeSeenOnHomepage,
} from "#src/client/notice.ts";

describe("#storeNoticeSeenOnHomepage", () => {
  it("marks the notice seen when loading the homepage", () => {
    const storage = fakeStorage();

    storeNoticeSeenOnHomepage({
      visitor: fakeVisitor({ storage }),
      route: "/",
    });

    assert.deepEqual(storage.writes, [["noticeSeen", "true"]]);
  });

  it("does not write on another route", () => {
    const storage = fakeStorage();

    storeNoticeSeenOnHomepage({
      visitor: fakeVisitor({ storage }),
      route: "/long",
    });

    assert.deepEqual(storage.writes, []);
  });
});

describe("#shouldShowNotice", () => {
  describe("when on the homepage", () => {
    it("does not show on a first visit", () => {
      assert.equal(
        shouldShowNotice({ visitor: fakeVisitor(), route: "/" }),
        false,
      );
    });
  });

  describe("when on another route", () => {
    it("shows on a first visit with a fine pointer", () => {
      assert.equal(
        shouldShowNotice({ visitor: fakeVisitor(), route: "/long" }),
        true,
      );
    });

    it("does not show once the flag is stored", () => {
      assert.equal(
        shouldShowNotice({
          visitor: fakeVisitor({
            storage: fakeStorage([["noticeSeen", "true"]]),
          }),
          route: "/long",
        }),
        false,
      );
    });

    it("does not show on a coarse pointer even on a first visit", () => {
      assert.equal(
        shouldShowNotice({
          visitor: fakeVisitor({ coarse: true }),
          route: "/long",
        }),
        false,
      );
    });
  });
});
