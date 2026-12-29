import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { wireGridLayoutRefresh } from "#src/client/use-grid-layout-refresh.ts";

interface WireScene {
  events: string[];
  resize: () => void;
  pixelRatioChange: () => void;
  fontsReady: () => Promise<void>;
  cleanup: () => void;
}

function wireScene(container: string | null): WireScene {
  const events: string[] = [];
  let resizeCallback: (() => void) | undefined;
  let pixelRatioCallback: (() => void) | undefined;
  let settleFonts: (() => void) | undefined;
  const fonts = new Promise<void>((resolve) => {
    settleFonts = resolve;
  });

  const cleanup = wireGridLayoutRefresh({
    container,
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
      "refresh",
    ]);
  });

  it("refreshes again when the observer fires", () => {
    const scene = wireScene("container");
    scene.resize();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "refresh",
      "refresh",
    ]);
  });

  it("refreshes again when the pixel ratio changes", () => {
    const scene = wireScene("container");
    scene.pixelRatioChange();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "refresh",
      "refresh",
    ]);
  });

  it("refreshes again when the fonts become ready", async () => {
    const scene = wireScene("container");
    await scene.fontsReady();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "refresh",
      "refresh",
    ]);
  });

  it("disconnects the observer and stops the pixel-ratio watch on teardown", () => {
    const scene = wireScene("container");
    scene.cleanup();

    assert.deepEqual(scene.events, [
      "observe:container",
      "watch-pixel-ratio",
      "refresh",
      "disconnect",
      "stop-pixel-ratio",
    ]);
  });

  it("wires nothing when the container is missing", () => {
    const scene = wireScene(null);

    scene.cleanup();

    assert.deepEqual(scene.events, []);
  });
});
