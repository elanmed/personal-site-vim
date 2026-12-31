import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCoarsePointerStore } from "#src/client/pointer.ts";
import { fakePointerQuery } from "#src/server/test-helpers.ts";

describe("#createCoarsePointerStore", () => {
  it("reads the query's matches through getSnapshot", () => {
    const query = fakePointerQuery(false);

    const store = createCoarsePointerStore({ matchMedia: query.matchMedia });

    assert.equal(store.getSnapshot(), false);
    query.changePointer(true);
    assert.equal(store.getSnapshot(), true);
  });

  it("registers a change listener on subscribe and removes it on cleanup", () => {
    const query = fakePointerQuery(false);

    const store = createCoarsePointerStore({ matchMedia: query.matchMedia });
    const unsubscribe = store.subscribe(() => undefined);

    assert.equal(query.listenerCount(), 1);
    unsubscribe();
    assert.equal(query.listenerCount(), 0);
  });

  it("notifies subscribers when the query's change event fires", () => {
    const query = fakePointerQuery(false);
    const store = createCoarsePointerStore({ matchMedia: query.matchMedia });
    let changes = 0;
    store.subscribe(() => {
      changes += 1;
    });

    query.changePointer(true);

    assert.equal(changes, 1);
  });
});
