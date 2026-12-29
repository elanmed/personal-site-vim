import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GridContext } from "#src/client/grid-state.ts";
import {
  gridScrollPublishAndSettle,
  gridScrollListeners,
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
  published: GridContext[];
  settled: GridContext[];
  calls: string[];
  cleanup: () => void;
}

interface ScrollListenersSceneOptions {
  helpOpen?: boolean;
  contextAt?: () => GridContext | null;
}

function scrollListenersScene(
  options: ScrollListenersSceneOptions = {},
): ScrollListenersScene {
  const scrollEvents = new FakeEvents();
  const glideEvents = new FakeEvents();
  const clock = fakeTimers();
  const published: GridContext[] = [];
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
      helpOpen: options.helpOpen === true,
      contextAt: options.contextAt ?? (() => CONTEXT),
      publishTopRow: (context) => {
        published.push(context);
      },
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
    published,
    settled,
    calls,
    cleanup,
  };
}

describe("#gridScrollListeners", () => {
  it("publishes the top row at once on scroll and arms the idle timer", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");

    assert.deepEqual(scene.published, [CONTEXT]);
    assert.deepEqual(scene.settled, []);
    assert.deepEqual(scene.clock.delays, [120]);
    scene.cleanup();
  });

  it("publishes and settles when the idle timer fires", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");
    scene.clock.runAll();

    assert.deepEqual(scene.published, [CONTEXT, CONTEXT]);
    assert.deepEqual(scene.settled, [CONTEXT]);
    assert.deepEqual(scene.clock.pendingIds(), []);
    scene.cleanup();
  });

  it("publishes and settles on scrollend, clearing the pending timer", () => {
    const scene = scrollListenersScene();

    scene.scrollEvents.fire("scroll");
    scene.scrollEvents.fire("scrollend");

    assert.deepEqual(scene.published, [CONTEXT, CONTEXT]);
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

  it("leaves the listeners off and settles nothing while help is open", () => {
    const scene = scrollListenersScene({ helpOpen: true });

    scene.scrollEvents.fire("scroll");
    scene.scrollEvents.fire("scrollend");
    scene.glideEvents.fire("wheel");

    assert.deepEqual(scene.scrollEvents.added, []);
    assert.deepEqual(scene.glideEvents.added, []);
    assert.deepEqual(scene.clock.delays, []);
    assert.deepEqual(scene.published, []);
    assert.deepEqual(scene.settled, []);
    assert.deepEqual(scene.calls, []);
    scene.cleanup();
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
  published: GridContext[];
  settled: GridContext[];
}

interface ScrollChangeSceneOptions {
  helpOpen: boolean;
  context: GridContext | null;
}

function scrollChangeScene(
  options: ScrollChangeSceneOptions,
): ScrollChangeScene {
  const published: GridContext[] = [];
  const settled: GridContext[] = [];

  gridScrollPublishAndSettle(
    { scrollTop: 40 },
    {
      helpOpen: options.helpOpen,
      contextAt: () => options.context,
      publishTopRow: (context) => {
        published.push(context);
      },
      settle: (context) => {
        settled.push(context);
      },
    },
  );

  return { published, settled };
}

describe("#gridScrollPublishAndSettle", () => {
  it("publishes and settles for the current context", () => {
    assert.deepEqual(scrollChangeScene({ helpOpen: false, context: CONTEXT }), {
      published: [CONTEXT],
      settled: [CONTEXT],
    });
  });

  it("publishes without settling while help is open", () => {
    assert.deepEqual(scrollChangeScene({ helpOpen: true, context: CONTEXT }), {
      published: [CONTEXT],
      settled: [],
    });
  });

  it("does nothing when there is no context yet", () => {
    assert.deepEqual(scrollChangeScene({ helpOpen: false, context: null }), {
      published: [],
      settled: [],
    });
  });
});
