const COARSE_POINTER_QUERY = "(pointer: coarse)";

interface MediaQueryListLike {
  matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}

export function isCoarsePointer(options: {
  matchMedia: (query: string) => { matches: boolean };
}): boolean {
  return options.matchMedia(COARSE_POINTER_QUERY).matches;
}

export function createCoarsePointerStore(options: {
  matchMedia: (query: string) => MediaQueryListLike;
}): {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => boolean;
} {
  const query = options.matchMedia(COARSE_POINTER_QUERY);

  return {
    subscribe: (onChange) => {
      query.addEventListener("change", onChange);
      return () => {
        query.removeEventListener("change", onChange);
      };
    },
    getSnapshot: () => query.matches,
  };
}
