import { useLayoutEffect } from "@tanstack/redact";
import {
  watchDevicePixelRatio,
  type ScreenLayoutStore,
} from "#src/client/geometry.ts";

interface LayoutRefreshObserver<Container> {
  observe: (target: Container) => void;
  disconnect: () => void;
}

interface GridLayoutRefreshOptions<Container> {
  container: Container | null;
  refresh: () => void;
  createObserver: (onChange: () => void) => LayoutRefreshObserver<Container>;
  watchPixelRatio: (onChange: () => void) => () => void;
  fontsReady: Promise<unknown>;
}

export function wireGridLayoutRefresh<Container>(
  options: GridLayoutRefreshOptions<Container>,
): () => void {
  const { container, refresh, createObserver, watchPixelRatio, fontsReady } =
    options;
  if (container === null) return () => undefined;

  const observer = createObserver(refresh);
  observer.observe(container);

  const stopPixelRatioWatch = watchPixelRatio(refresh);

  void fontsReady.then(refresh);

  refresh();

  return () => {
    observer.disconnect();
    stopPixelRatioWatch();
  };
}

interface UseGridLayoutRefreshOptions {
  containerRef: { current: HTMLDivElement | null };
  layoutStore: ScreenLayoutStore;
}

export function useGridLayoutRefresh({
  containerRef,
  layoutStore,
}: UseGridLayoutRefreshOptions): void {
  useLayoutEffect(() => {
    return wireGridLayoutRefresh({
      container: containerRef.current,
      refresh: layoutStore.refresh,
      createObserver: (onChange) => new ResizeObserver(onChange),
      watchPixelRatio: (onChange) =>
        watchDevicePixelRatio({
          currentDpr: () => window.devicePixelRatio,
          matchMedia: (query) => window.matchMedia(query),
          onChange,
        }),
      fontsReady: document.fonts.ready,
    });
  }, [layoutStore]);
}
