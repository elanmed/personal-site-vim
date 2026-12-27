import {
  reducer,
  type GridAction,
  type GridState,
} from "#src/client/grid-state.ts";

export interface GridStore {
  getState: () => GridState;
  subscribe: (listener: () => void) => () => void;
  dispatch: (action: GridAction) => void;
}

export interface CreateGridStoreOptions {
  initialState: GridState;
  listener: (action: GridAction, previous: GridState, next: GridState) => void;
}

export function createGridStore(options: CreateGridStoreOptions): GridStore {
  let state = options.initialState;
  const subscribers = new Set<() => void>();

  return {
    getState: () => state,
    subscribe: (listener) => {
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
      };
    },
    dispatch: (action) => {
      const previous = state;
      state = reducer(previous, action);

      for (const listener of Array.from(subscribers)) listener();

      options.listener(action, previous, state);
    },
  };
}
