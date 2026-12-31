const COARSE_POINTER_QUERY = "(pointer: coarse)";

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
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
