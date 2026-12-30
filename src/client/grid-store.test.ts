import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GridAction, GridState } from "#src/client/grid-state.ts";
import { initialState } from "#src/client/grid-state.ts";
import { createGridStore } from "#src/client/grid-store.ts";

function closedState(): GridState {
  return initialState({
    mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
  });
}

describe("#createGridStore", () => {
  it("starts at the initial state", () => {
    const state = closedState();
    const store = createGridStore({
      initialState: state,
      listener: () => undefined,
    });

    assert.equal(store.getState(), state);
  });

  it("reduces on dispatch and notifies subscribers once", () => {
    const store = createGridStore({
      initialState: closedState(),
      listener: () => undefined,
    });
    let calls = 0;
    store.subscribe(() => {
      calls++;
    });

    store.dispatch({ type: "pointer-down", point: { x: 1, y: 2 } });

    assert.deepEqual(store.getState().pointerDown, { x: 1, y: 2 });
    assert.equal(calls, 1);
  });

  it("hands the listener the action, the previous and the next state", () => {
    const initial = closedState();
    const seen: [GridAction, GridState, GridState][] = [];
    const store = createGridStore({
      initialState: initial,
      listener: (action, previous, next) => {
        seen.push([action, previous, next]);
      },
    });
    const action: GridAction = { type: "pointer-down", point: { x: 1, y: 2 } };

    store.dispatch(action);

    assert.deepEqual(seen, [[action, initial, store.getState()]]);
  });

  it("keeps the same state when the reducer changes nothing", () => {
    const state = closedState();
    const seen: GridState[] = [];
    const store = createGridStore({
      initialState: state,
      listener: (_action, _previous, next) => {
        seen.push(next);
      },
    });

    store.dispatch({
      type: "cursor-mode",
      mdCursor: { mdRow: 0, mdCol: 0, desiredColumn: 0 },
    });

    assert.equal(store.getState(), state);
    assert.deepEqual(seen, [state]);
  });

  it("stops notifying an unsubscribed listener", () => {
    const store = createGridStore({
      initialState: closedState(),
      listener: () => undefined,
    });
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls++;
    });

    unsubscribe();
    store.dispatch({ type: "pointer-down", point: { x: 1, y: 2 } });

    assert.equal(calls, 0);
  });
});
