import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GridContext } from "#src/client/grid-state.ts";
import {
  gridScrollListeners,
  gridScrollSettle,
  subscribeScrollTop,
} from "#src/client/use-grid-scroll.ts";

const CONTEXT: GridContext = {
  mdRows: [[{ ch: "a", group: "text" }]],
  screenRows: [
    {
      fromMdRow: 0,
      fromMdCol: 0,
      cells: [{ ch: "a", group: "text" }],
      usedCols: 1,
    },
  ],
  geometry: { cellW: 10, cellH: 20, cols: 76, rows: 20, gutterCols: 4 },
  scrollTop: 40,
};

class FakeEvents {
  added: string[] = [];
  removed: string[] = [];
  private listeners = new Map<string, (() => void)[]>();

  addEventListener = (type: string, listener: () => void): void => {
    this.added.push(type);
    const existing = this.listeners.get(type);
    this.listeners.set(
      type,
      existing === undefined ? [listener] : [...existing, listener],
    );
  };

  removeEventListener = (type: string, listener: () => void): void => {
    this.removed.push(type);
    const existing = this.listeners.get(type);
    if (existing === undefined) return;
    this.listeners.set(
      type,
      existing.filter((entry) => entry !== listener),
    );
  };

  fire(type: string): void {
    const listeners = this.listeners.get(type);
    if (listeners === undefined) return;
    for (const listener of listeners) listener();
  }
}

interface FakeTimers {
  timers: {
    setTimeout: (callback: () => void, delayMs: number) => number;
    clearTimeout: (id: number) => void;
  };
  delays: number[];
  cleared: number[];
  pendingIds: () => number[];
  runAll: () => void;
}

function fakeTimers(): FakeTimers {
  let nextId = 1;
  const pending = new Map<number, () => void>();
  const delays: number[] = [];
  const cleared: number[] = [];

  return {
    timers: {
      setTimeout: (callback, delayMs) => {
        const id = nextId;
        nextId += 1;
        pending.set(id, callback);
        delays.push(delayMs);
        return id;
      },
      clearTimeout: (id) => {
        cleared.push(id);
        pending.delete(id);
      },
    },
    delays,
    cleared,
    pendingIds: () => Array.from(pending.keys()),
    runAll: () => {
      for (const callback of Array.from(pending.values())) callback();
      pending.clear();
    },
  };
}

interface ScrollListenersScene {
  scrollEvents: FakeEvents;
  glideEvents: FakeEvents;
  clock: FakeTimers;
  settled: GridContext[];
  calls: string[];
  cleanup: () => void;
}

interface ScrollListenersSceneOptions {
  contextAt?: () => GridContext | null;
}

function scrollListenersScene(
  options: ScrollListenersSceneOptions = {},
): ScrollListenersScene {
  const scrollEvents = new FakeEvents();
  const glideEvents = new FakeEvents();
  const clock = fakeTimers();
  const settled: GridContext[] = [];
  const calls: string[] = [];

  const cleanup = gridScrollListeners(
    {
      scrollTop: 40,
      addEventListener: scrollEvents.addEventListener,
      removeEventListener: scrollEvents.removeEventListener,
    },
    {
      glideTarget: {
        addEventListener: glideEvents.addEventListener,
        removeEventListener: glideEvents.removeEventListener,
      },
      timers: clock.timers,
      contextAt: options.contextAt ?? (() => CONTEXT),
      settle: (context) => {
        settled.push(context);
      },
      endGlide: () => {
        calls.push("end-glide");
      },
    },
  );

  return {
    scrollEvents,
    glideEvents,
    clock,
    settled,
    calls,
    cleanup,
  };
}

describe("#gridScrollListeners", () => {
  it("arms the idle timer on scroll", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");

    assert.deepEqual(scene.settled, []);
    assert.deepEqual(scene.clock.delays, [120]);
    scene.cleanup();
  });

  it("settles when the idle timer fires", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");
    scene.clock.runAll();

    assert.deepEqual(scene.settled, [CONTEXT]);
    assert.deepEqual(scene.clock.pendingIds(), []);
    scene.cleanup();
  });

  it("settles on scrollend, clearing the pending timer", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");
    scene.scrollEvents.fire("scrollend");

    assert.deepEqual(scene.settled, [CONTEXT]);
    assert.deepEqual(scene.clock.cleared, [1]);
    assert.deepEqual(scene.clock.pendingIds(), []);
    scene.cleanup();
  });

  it("replaces the pending timer on a further scroll", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");
    scene.scrollEvents.fire("scroll");

    assert.deepEqual(scene.clock.delays, [120, 120]);
    assert.deepEqual(scene.clock.cleared, [1]);
    assert.deepEqual(scene.clock.pendingIds(), [2]);
    scene.cleanup();
  });

  it("clears the pending timer and removes the listeners on teardown", () => {
    const scene = scrollListenersScene();
    scene.scrollEvents.fire("scroll");

    scene.cleanup();

    assert.deepEqual(scene.clock.cleared, [1]);
    assert.deepEqual(scene.clock.pendingIds(), []);
    assert.deepEqual(scene.scrollEvents.added, ["scrollend", "scroll"]);
    assert.deepEqual(scene.scrollEvents.removed, ["scrollend", "scroll"]);
    assert.deepEqual(scene.glideEvents.added, ["wheel", "touchmove"]);
    assert.deepEqual(scene.glideEvents.removed, ["wheel", "touchmove"]);
  });

  it("ends the glide on wheel and touchmove", () => {
    const scene = scrollListenersScene();

    scene.glideEvents.fire("wheel");
    scene.glideEvents.fire("touchmove");

    assert.deepEqual(scene.calls, ["end-glide", "end-glide"]);
    scene.cleanup();
  });
});

interface ScrollChangeScene {
  settled: GridContext[];
}

interface ScrollChangeSceneOptions {
  context: GridContext | null;
}

function scrollChangeScene(
  options: ScrollChangeSceneOptions,
): ScrollChangeScene {
  const settled: GridContext[] = [];

  gridScrollSettle(
    { scrollTop: 40 },
    {
      contextAt: () => options.context,
      settle: (context) => {
        settled.push(context);
      },
    },
  );

  return { settled };
}

describe("#gridScrollSettle", () => {
  it("settles for the current context", () => {
    assert.deepEqual(scrollChangeScene({ context: CONTEXT }), {
      settled: [CONTEXT],
    });
  });

  it("does nothing when there is no context yet", () => {
    assert.deepEqual(scrollChangeScene({ context: null }), { settled: [] });
  });
});

interface FakeAnimationFrames {
  frames: {
    requestAnimationFrame: (callback: () => void) => number;
    cancelAnimationFrame: (id: number) => void;
  };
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
  scroll: {
    scrollTop: number;
    addEventListener: (type: string, listener: () => void) => void;
    removeEventListener: (type: string, listener: () => void) => void;
  };
  events: FakeEvents;
  clock: FakeAnimationFrames;
  published: number[];
  cleanup: () => void;
}

function scrollTopScene(): ScrollTopScene {
  const events = new FakeEvents();
  const clock = fakeAnimationFrames();
  const scroll = {
    scrollTop: 0,
    addEventListener: events.addEventListener,
    removeEventListener: events.removeEventListener,
  };
  const published: number[] = [];

  const cleanup = subscribeScrollTop(scroll, {
    frames: clock.frames,
    onChange: (scrollTop) => {
      published.push(scrollTop);
    },
  });

  return { scroll, events, clock, published, cleanup };
}

describe("#subscribeScrollTop", () => {
  it("publishes the scroll position at most once per animation frame", () => {
    const scene = scrollTopScene();

    scene.scroll.scrollTop = 40;
    scene.events.fire("scroll");
    scene.scroll.scrollTop = 80;
    scene.events.fire("scroll");
    assert.deepEqual(scene.clock.pendingIds(), [1]);
    assert.deepEqual(scene.published, []);

    scene.clock.runFrame();
    assert.deepEqual(scene.published, [80]);

    scene.scroll.scrollTop = 120;
    scene.events.fire("scroll");
    scene.clock.runFrame();
    assert.deepEqual(scene.published, [80, 120]);
    scene.cleanup();
  });

  it("cancels the pending frame and removes the listener on teardown", () => {
    const scene = scrollTopScene();

    scene.events.fire("scroll");
    scene.cleanup();
    scene.clock.runFrame();

    assert.deepEqual(scene.published, []);
    assert.deepEqual(scene.clock.cancelled, [1]);
    assert.deepEqual(scene.clock.pendingIds(), []);
    assert.deepEqual(scene.events.removed, ["scroll"]);
  });
});
