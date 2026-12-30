import { useLayoutEffect } from "@tanstack/redact";
import {
  measureGrid,
  watchDevicePixelRatio,
  type GridMeasurement,
  type ScreenLayoutStore,
} from "#src/client/geometry.ts";

interface LayoutRefreshObserver<Container> {
  observe: (target: Container) => void;
  disconnect: () => void;
}

interface GridLayoutRefreshOptions<Container> {
  container: Container | null;
  measure: () => GridMeasurement | null;
  refresh: (measurement: GridMeasurement) => void;
  createObserver: (onChange: () => void) => LayoutRefreshObserver<Container>;
  watchPixelRatio: (onChange: () => void) => () => void;
  fontsReady: Promise<unknown>;
}

export function wireGridLayoutRefresh<Container>(
  options: GridLayoutRefreshOptions<Container>,
): () => void {
  const {
    container,
    measure,
    refresh,
    createObserver,
    watchPixelRatio,
    fontsReady,
  } = options;
  if (container === null) return () => undefined;

  const runRefresh = () => {
    const measurement = measure();
    if (measurement !== null) refresh(measurement);
  };
  const observer = createObserver(runRefresh);
  observer.observe(container);

  const stopPixelRatioWatch = watchPixelRatio(runRefresh);

  void fontsReady.then(runRefresh);

  runRefresh();

  return () => {
    observer.disconnect();
    stopPixelRatioWatch();
  };
}

interface UseGridLayoutRefreshOptions {
  containerRef: { current: HTMLDivElement | null };
  scrollRef: { current: HTMLDivElement | null };
  probeRef: { current: HTMLSpanElement | null };
  layoutStore: ScreenLayoutStore;
}

export function useGridLayoutRefresh({
  containerRef,
  scrollRef,
  probeRef,
  layoutStore,
}: UseGridLayoutRefreshOptions): void {
  useLayoutEffect(() => {
    return wireGridLayoutRefresh({
      container: containerRef.current,
      measure: () =>
        measureGrid({
          container: containerRef.current,
          scroll: scrollRef.current,
          probe: probeRef.current,
        }),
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
  }, [layoutStore, containerRef, scrollRef, probeRef]);
}
