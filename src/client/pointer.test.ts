import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createCoarsePointerStore,
  isCoarsePointer,
} from "#src/client/pointer.ts";

describe("#isCoarsePointer", () => {
  it("is true when the coarse pointer query matches", () => {
    assert.equal(
      isCoarsePointer({ matchMedia: () => ({ matches: true }) }),
      true,
    );
  });

  it("is false on a fine pointer", () => {
    assert.equal(
      isCoarsePointer({ matchMedia: () => ({ matches: false }) }),
      false,
    );
  });
});

describe("#createCoarsePointerStore", () => {
  it("reads the query's matches through getSnapshot", () => {
    const query = fakeQueryList(false);

    const store = createCoarsePointerStore({
      matchMedia: () => query.list,
    });

    assert.equal(store.getSnapshot(), false);
    query.list.matches = true;
    assert.equal(store.getSnapshot(), true);
  });

  it("registers a change listener on subscribe and removes it on cleanup", () => {
    const query = fakeQueryList(false);

    const store = createCoarsePointerStore({
      matchMedia: () => query.list,
    });
    const unsubscribe = store.subscribe(() => undefined);

    assert.equal(query.listeners.size, 1);
    unsubscribe();
    assert.equal(query.listeners.size, 0);
  });

  it("notifies subscribers when the query's change event fires", () => {
    const query = fakeQueryList(false);
    const store = createCoarsePointerStore({
      matchMedia: () => query.list,
    });
    let changes = 0;
    store.subscribe(() => {
      changes += 1;
    });

    query.list.matches = true;
    for (const listener of query.listeners) listener();

    assert.equal(changes, 1);
  });
});

function fakeQueryList(matches: boolean) {
  const listeners = new Set<() => void>();
  const list = {
    matches,
    addEventListener: (type: "change", listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (type: "change", listener: () => void) => {
      listeners.delete(listener);
    },
  };

  return { list, listeners };
}
