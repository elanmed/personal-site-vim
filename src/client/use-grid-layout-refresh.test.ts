import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GridMeasurement } from "#src/client/geometry.ts";
import { wireGridLayoutRefresh } from "#src/client/use-grid-layout-refresh.ts";

interface WireScene {
  events: string[];
  resize: () => void;
  pixelRatioChange: () => void;
  fontsReady: () => Promise<void>;
  cleanup: () => void;
}

function wireScene(
  container: string | null,
  options?: { measure?: () => GridMeasurement | null },
): WireScene {
  const events: string[] = [];
  let resizeCallback: (() => void) | undefined;
  let pixelRatioCallback: (() => void) | undefined;
  let settleFonts: (() => void) | undefined;
  const fonts = new Promise<void>((resolve) => {
    settleFonts = resolve;
  });

  const cleanup = wireGridLayoutRefresh({
    container,
    measure: () => {
      events.push("measure");

      return options?.measure === undefined
        ? { cellSize: { cellW: 10, cellH: 20 }, box: { width: 80, height: 60 } }
        : options.measure();
    },
    refresh: () => {
      events.push("refresh");
    },
    createObserver: (onChange) => {
      resizeCallback = onChange;
      return {
        observe: (target) => {
          events.push(`observe:${target}`);
        },
        disconnect: () => {
          events.push("disconnect");
        },
      };
    },
    watchPixelRatio: (onChange) => {
      pixelRatioCallback = onChange;
      events.push("watch-pixel-ratio");
      return () => {
        events.push("stop-pixel-ratio");
      };
    },
    fontsReady: fonts,
  });

  return {
    events,
    resize: () => {
      assert.ok(resizeCallback !== undefined);
      resizeCallback();
    },
    pixelRatioChange: () => {
      assert.ok(pixelRatioCallback !== undefined);
      pixelRatioCallback();
    },
    fontsReady: async () => {
      assert.ok(settleFonts !== undefined);
      settleFonts();
      await fonts;
    },
    cleanup,
  };
}

describe("#wireGridLayoutRefresh", () => {
  it("observes the container, starts the pixel-ratio watch and refreshes once", () => {
    const scene = wireScene("container");

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "measure",
      "refresh",
    ]);
  });

  it("refreshes again when the observer fires, measuring first (§10.4)", () => {
    const scene = wireScene("container");
    scene.resize();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "measure",
      "refresh",
      "measure",
      "refresh",
    ]);
  });

  it("refreshes again when the pixel ratio changes", () => {
    const scene = wireScene("container");
    scene.pixelRatioChange();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "measure",
      "refresh",
      "measure",
      "refresh",
    ]);
  });

  it("refreshes again when the fonts become ready", async () => {
    const scene = wireScene("container");
    await scene.fontsReady();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "measure",
      "refresh",
      "measure",
      "refresh",
    ]);
  });

  it("disconnects the observer and stops the pixel-ratio watch on teardown", () => {
    const scene = wireScene("container");
    scene.cleanup();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "measure",
      "refresh",
      "disconnect",
      "stop-pixel-ratio",
    ]);
  });

  it("skips the refresh while the grid elements are not measurable", () => {
    const scene = wireScene("container", { measure: () => null });

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "measure",
    ]);
  });

  it("wires nothing when the container is missing", () => {
    const scene = wireScene(null);

    scene.cleanup();

    assert.deepEqual(scene.events, []);
  });
});
