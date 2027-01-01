import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  subscribeScrollTop,
  type AnimationFrames,
} from "#src/client/use-grid-row-window.ts";
import { fakeBrowser, type FakeBrowser } from "#src/server/test-helpers.ts";

interface FakeAnimationFrames {
  frames: AnimationFrames;
  cancelled: number[];
  pendingIds: () => number[];
  runFrame: () => void;
}

function fakeAnimationFrames(): FakeAnimationFrames {
  let nextId = 1;
  const pending = new Map<number, () => void>();
  const cancelled: number[] = [];

  return {
    frames: {
      requestAnimationFrame: (callback) => {
        const id = nextId;
        nextId += 1;
        pending.set(id, callback);
        return id;
      },
      cancelAnimationFrame: (id) => {
        cancelled.push(id);
        pending.delete(id);
      },
    },
    cancelled,
    pendingIds: () => Array.from(pending.keys()),
    runFrame: () => {
      for (const callback of Array.from(pending.values())) callback();
      pending.clear();
    },
  };
}

interface ScrollTopScene {
  browser: FakeBrowser;
  clock: FakeAnimationFrames;
  published: number[];
  cleanup: () => void;
}

function scrollTopScene(): ScrollTopScene {
  const browser = fakeBrowser();
  const clock = fakeAnimationFrames();
  const published: number[] = [];

  const cleanup = subscribeScrollTop(browser.scroll, {
    frames: clock.frames,
    onChange: (scrollTop) => {
      published.push(scrollTop);
    },
  });

  return { browser, clock, published, cleanup };
}

describe("#subscribeScrollTop", () => {
  it("publishes the scroll position at most once per animation frame", () => {
    const scene = scrollTopScene();

    scene.browser.scroll.scrollTop = 40;
    scene.browser.scroll.fire("scroll");
    scene.browser.scroll.scrollTop = 80;
    scene.browser.scroll.fire("scroll");
    assert.deepEqual(scene.clock.pendingIds(), [1]);
    assert.deepEqual(scene.published, []);

    scene.clock.runFrame();
    assert.deepEqual(scene.published, [80]);

    scene.browser.scroll.scrollTop = 120;
    scene.browser.scroll.fire("scroll");
    scene.clock.runFrame();
    assert.deepEqual(scene.published, [80, 120]);
    scene.cleanup();
  });

  it("cancels the pending frame and removes the listener on teardown", () => {
    const scene = scrollTopScene();

    scene.browser.scroll.fire("scroll");
    scene.cleanup();
    scene.clock.runFrame();

    assert.deepEqual(scene.published, []);
    assert.deepEqual(scene.clock.cancelled, [1]);
    assert.deepEqual(scene.clock.pendingIds(), []);
    assert.deepEqual(scene.browser.scroll.listenerTypes(), []);
  });
});
