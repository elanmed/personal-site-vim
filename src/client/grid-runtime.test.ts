import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createScreenLayoutStore,
  type ScreenLayoutStore,
} from "#src/client/geometry.ts";
import {
  createGridRuntime,
  type GridRuntime,
} from "#src/client/grid-runtime.ts";
import {
  effectsOf,
  type GridAction,
  type GridEffect,
} from "#src/client/grid-state.ts";
import {
  fakeBrowser,
  fakeKeyEvent,
  lineOf,
  type FakeBrowser,
} from "#src/server/test-helpers.ts";
import type { MdRow } from "#src/shared/types.ts";

const MD_ROWS: MdRow[] = Array.from({ length: 30 }, () => lineOf("alpha"));

interface RuntimeScene {
  browser: FakeBrowser;
  runtime: GridRuntime;
  actions: GridAction[];
  effects: GridEffect[];
  glideEnded: () => boolean;
}

interface RuntimeSceneOptions {
  attach?: boolean;
  coarse?: boolean;
  laidOut?: boolean;
  scrollTop?: number;
}

function layoutStoreFor(laidOut: boolean): ScreenLayoutStore {
  const layoutStore = createScreenLayoutStore({ mdRows: MD_ROWS });
  if (!laidOut) return layoutStore;

  layoutStore.refresh({
    cellSize: { cellW: 10, cellH: 20 },
    box: { width: 400, height: 200 },
  });

  return layoutStore;
}

function runtimeScene(options: RuntimeSceneOptions = {}): RuntimeScene {
  const browser = fakeBrowser({ coarse: options.coarse === true });
  const layoutStore = layoutStoreFor(options.laidOut !== false);
  const actions: GridAction[] = [];
  const effects: GridEffect[] = [];
  let glideEnded = false;

  browser.scroll.scrollTop = options.scrollTop ?? 0;

  const runtime = createGridRuntime({
    mdRows: MD_ROWS,
    visitor: browser.visitor,
    layoutStore,
    container: { current: browser.container },
    scroll: { current: browser.scroll },
    glideTarget: browser.glideTarget,
    timers: browser.timers,
    onAction: (action, previous, next) => {
      actions.push(action);
      effects.push(...effectsOf(previous, action, next));
    },
    endGlide: () => {
      glideEnded = true;
    },
  });

  if (options.attach !== false) {
    runtime.attach();
    actions.length = 0;
    effects.length = 0;
  }

  return { browser, runtime, actions, effects, glideEnded: () => glideEnded };
}

describe("#createGridRuntime", () => {
  describe("when the visitor is key-driven", () => {
    it("handles a motion and prevents the default", () => {
      const scene = runtimeScene();

      const event = fakeKeyEvent("j");
      scene.browser.container.fire("keydown", event);

      assert.equal(event.defaultPrevented, true);
      assert.deepEqual(scene.runtime.getSnapshot().mdCursor, {
        mdRow: 1,
        mdCol: 0,
        desiredColumn: 0,
      });
    });

    it("prevents the default of a repeat Space press the browser would scroll with", () => {
      const scene = runtimeScene();

      const event = fakeKeyEvent(" ", { repeat: true });
      scene.browser.container.fire("keydown", event);

      assert.equal(event.defaultPrevented, true);
      const press = scene.actions.find((action) => action.type === "press");
      assert.ok(press !== undefined);
      assert.equal(press.repeat, true);
    });

    it("shows the unknown-key message for an unbound key and prevents nothing", () => {
      const scene = runtimeScene();

      const event = fakeKeyEvent("x");
      scene.browser.container.fire("keydown", event);

      assert.equal(event.defaultPrevented, false);
      assert.equal(scene.runtime.getSnapshot().message, "unknown key: x");
    });

    it("notifies its subscribers until they unsubscribe", () => {
      const scene = runtimeScene();
      let notifications = 0;
      const unsubscribe = scene.runtime.subscribe(() => {
        notifications += 1;
      });

      scene.browser.container.fire("keydown", fakeKeyEvent("j"));
      assert.equal(notifications, 1);

      unsubscribe();
      scene.browser.container.fire("keydown", fakeKeyEvent("j"));
      assert.equal(notifications, 1);
    });
  });

  it("ignores a keypress from a coarse-pointer visitor", () => {
    const scene = runtimeScene({ coarse: true });

    const event = fakeKeyEvent("j");
    scene.browser.container.fire("keydown", event);

    assert.equal(event.defaultPrevented, false);
    assert.deepEqual(scene.actions, []);
  });

  describe("when the ScreenRows are not laid out yet", () => {
    it("dispatches nothing when a scroll settles", () => {
      const scene = runtimeScene({ laidOut: false });

      scene.browser.scroll.scrollTop = 45;
      scene.browser.scroll.fire("scrollend");

      assert.deepEqual(scene.actions, []);
    });

    it("ignores a keypress", () => {
      const scene = runtimeScene({ laidOut: false });

      const event = fakeKeyEvent("j");
      scene.browser.container.fire("keydown", event);

      assert.equal(event.defaultPrevented, false);
      assert.deepEqual(scene.actions, []);
    });
  });

  describe("when a scroll ends on scrollend", () => {
    it("clamps the MdCursor into the Viewport and snaps the scroll", () => {
      const scene = runtimeScene();
      scene.browser.scroll.scrollTop = 45;
      scene.browser.scroll.fire("scrollend");

      assert.deepEqual(scene.effects, [
        { type: "snap-scroll", scrollTop: 40 },
        { type: "persist-top", top: { mdRow: 2, mdCol: 0 } },
        {
          type: "persist-cursor",
          mdCursor: { mdRow: 2, mdCol: 0, desiredColumn: 0 },
        },
      ]);
      assert.deepEqual(scene.runtime.getSnapshot().mdCursor, {
        mdRow: 2,
        mdCol: 0,
        desiredColumn: 0,
      });
    });

    it("clears the idle timer the scroll armed", () => {
      const scene = runtimeScene();
      scene.browser.scroll.scrollTop = 45;
      scene.browser.scroll.fire("scroll");
      assert.deepEqual(scene.browser.timers.pendingDelays(), [120]);

      scene.browser.scroll.fire("scrollend");

      assert.deepEqual(scene.browser.timers.pendingDelays(), []);
    });
  });

  it("settles the Grid context when a scroll goes idle", () => {
    const scene = runtimeScene();
    scene.browser.scroll.scrollTop = 45;
    scene.browser.scroll.fire("scroll");

    assert.deepEqual(scene.runtime.getSnapshot().mdCursor, {
      mdRow: 0,
      mdCol: 0,
      desiredColumn: 0,
    });

    scene.browser.timers.runPending();

    assert.deepEqual(scene.runtime.getSnapshot().mdCursor, {
      mdRow: 2,
      mdCol: 0,
      desiredColumn: 0,
    });
  });

  it("replaces the pending idle timer when a further scroll arrives", () => {
    const scene = runtimeScene();
    scene.browser.scroll.fire("scroll");
    scene.browser.scroll.fire("scroll");

    assert.deepEqual(scene.browser.timers.pendingDelays(), [120]);
  });

  describe("when the Glide is interrupted", () => {
    it("ends the Glide on a wheel", () => {
      const scene = runtimeScene();

      scene.browser.glideTarget.fire("wheel");

      assert.equal(scene.glideEnded(), true);
    });

    it("ends the Glide on a touch move", () => {
      const scene = runtimeScene();

      scene.browser.glideTarget.fire("touchmove");

      assert.equal(scene.glideEnded(), true);
    });
  });

  describe("when it attaches", () => {
    it("settles a scroll that sits between ScreenRows", () => {
      const scene = runtimeScene({ attach: false, scrollTop: 45 });

      scene.runtime.attach();

      assert.deepEqual(scene.runtime.getSnapshot().mdCursor, {
        mdRow: 2,
        mdCol: 0,
        desiredColumn: 0,
      });
    });

    it("registers one set of listeners when attached twice", () => {
      const scene = runtimeScene({ attach: false });

      scene.runtime.attach();
      scene.runtime.attach();
      scene.browser.container.fire("keydown", fakeKeyEvent("j"));

      assert.deepEqual(scene.browser.container.listenerTypes(), ["keydown"]);
      assert.deepEqual(scene.runtime.getSnapshot().mdCursor, {
        mdRow: 1,
        mdCol: 0,
        desiredColumn: 0,
      });
    });

    it("registers the keyboard, the scroll and the Glide listeners", () => {
      const scene = runtimeScene();

      assert.deepEqual(scene.browser.container.listenerTypes(), ["keydown"]);
      assert.deepEqual(scene.browser.scroll.listenerTypes(), [
        "scrollend",
        "scroll",
      ]);
      assert.deepEqual(scene.browser.glideTarget.listenerTypes(), [
        "wheel",
        "touchmove",
      ]);
    });
  });

  describe("when it detaches", () => {
    it("removes every listener it attached", () => {
      const scene = runtimeScene();

      scene.runtime.detach();

      assert.deepEqual(scene.browser.container.listenerTypes(), []);
      assert.deepEqual(scene.browser.scroll.listenerTypes(), []);
      assert.deepEqual(scene.browser.glideTarget.listenerTypes(), []);
    });

    it("clears the idle timer the scroll armed and stops reacting to keys", () => {
      const scene = runtimeScene();
      scene.browser.scroll.fire("scroll");

      scene.runtime.detach();
      scene.browser.container.fire("keydown", fakeKeyEvent("j"));

      assert.deepEqual(scene.browser.timers.pendingDelays(), []);
      assert.deepEqual(scene.actions, []);
    });
  });
});
