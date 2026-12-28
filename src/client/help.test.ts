import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fakeStorage } from "#src/server/test-helpers.ts";
import {
  loadHelpSeen,
  shouldAutoOpenHelp,
  storeHelpSeen,
  storeKeymapsSeenOnHomepage,
} from "#src/client/help.ts";

describe("#storeHelpSeen", () => {
  it("marks the help dialog seen under the helpSeen key", () => {
    const storage = fakeStorage();

    storeHelpSeen({ storage });

    assert.deepEqual(storage.writes, [["helpSeen", "true"]]);
  });

  it("does not write again once the help dialog has been seen", () => {
    const storage = fakeStorage([["helpSeen", "true"]]);

    storeHelpSeen({ storage });

    assert.deepEqual(storage.writes, []);
  });
});

describe("#loadHelpSeen", () => {
  it("reports a visit already seen when the flag is stored", () => {
    const storage = fakeStorage([["helpSeen", "true"]]);

    assert.equal(loadHelpSeen({ storage }), true);
  });

  it("reports a first visit when nothing is stored", () => {
    assert.equal(loadHelpSeen({ storage: fakeStorage() }), false);
  });

  it("reports a first visit when the stored flag is not true", () => {
    const storage = fakeStorage([["helpSeen", "yes"]]);

    assert.equal(loadHelpSeen({ storage }), false);
  });
});

describe("#storeKeymapsSeenOnHomepage", () => {
  it("marks the keymaps seen when loading the homepage", () => {
    const storage = fakeStorage();

    storeKeymapsSeenOnHomepage({ storage, route: "/" });

    assert.deepEqual(storage.writes, [["helpSeen", "true"]]);
  });

  it("does not write on another route", () => {
    const storage = fakeStorage();

    storeKeymapsSeenOnHomepage({ storage, route: "/long" });

    assert.deepEqual(storage.writes, []);
  });
});

describe("#shouldAutoOpenHelp", () => {
  describe("when on the homepage", () => {
    it("does not open on a first visit", () => {
      assert.equal(
        shouldAutoOpenHelp({
          storage: fakeStorage(),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/",
        }),
        false,
      );
    });

    it("does not open once the flag is stored", () => {
      assert.equal(
        shouldAutoOpenHelp({
          storage: fakeStorage([["helpSeen", "true"]]),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/",
        }),
        false,
      );
    });
  });

  describe("when on another route", () => {
    it("opens on a first visit with a fine pointer", () => {
      assert.equal(
        shouldAutoOpenHelp({
          storage: fakeStorage(),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/long",
        }),
        true,
      );
    });

    it("does not open once the flag is stored", () => {
      assert.equal(
        shouldAutoOpenHelp({
          storage: fakeStorage([["helpSeen", "true"]]),
          matchMedia: fakeMatchMedia({ "(pointer: coarse)": false }),
          route: "/long",
        }),
        false,
      );
    });

    it("does not open on a coarse pointer even on a first visit", () => {
      assert.equal(
        shouldAutoOpenHelp({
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
