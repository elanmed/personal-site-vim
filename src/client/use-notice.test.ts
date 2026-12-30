import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { noticeDismissListeners } from "#src/client/use-notice.ts";

interface Registered {
  type: string;
  listener: () => void;
  capture: boolean;
}

class FakeNoticeEvents {
  registered: Registered[] = [];
  removed: Registered[] = [];
  delays: number[] = [];
  private nextTimer = 1;
  private timers = new Map<number, () => void>();

  addEventListener = (
    type: "keydown" | "click",
    listener: () => void,
    capture: boolean,
  ): void => {
    this.registered.push({ type, listener, capture });
  };

  removeEventListener = (
    type: "keydown" | "click",
    listener: () => void,
    capture: boolean,
  ): void => {
    this.removed.push({ type, listener, capture });
  };

  setTimeout = (callback: () => void, delayMs: number): number => {
    const id = this.nextTimer;
    this.nextTimer += 1;
    this.timers.set(id, callback);
    this.delays.push(delayMs);
    return id;
  };

  clearTimeout = (id: number): void => {
    this.timers.delete(id);
  };

  fire(type: string): void {
    for (const entry of this.registered) {
      if (entry.type === type) entry.listener();
    }
  }

  fireTimer(): void {
    for (const callback of Array.from(this.timers.values())) callback();
  }

  pendingTimers(): number {
    return this.timers.size;
  }
}

function dismissScene() {
  const target = new FakeNoticeEvents();
  const dismissals: string[] = [];
  const cleanup = noticeDismissListeners(target, () => {
    dismissals.push("dismiss");
  });

  return { target, dismissals, cleanup };
}

describe("#noticeDismissListeners", () => {
  it("dismisses on any keydown, any click or the 8s timer", () => {
    const { target, dismissals } = dismissScene();

    target.fire("keydown");
    target.fire("click");
    target.fireTimer();

    assert.deepEqual(dismissals, ["dismiss", "dismiss", "dismiss"]);
    assert.deepEqual(target.delays, [8000]);
  });

  it("listens in the capture phase so dismissal runs before the grid handles the event", () => {
    const { target, cleanup } = dismissScene();

    assert.deepEqual(
      target.registered.map((entry) => [entry.type, entry.capture]),
      [
        ["keydown", true],
        ["click", true],
      ],
    );
    cleanup();
  });

  it("removes the listeners and clears the timer on cleanup", () => {
    const { target, cleanup } = dismissScene();

    cleanup();

    assert.deepEqual(
      target.removed.map((entry) => [entry.type, entry.capture]),
      [
        ["keydown", true],
        ["click", true],
      ],
    );
    assert.equal(target.pendingTimers(), 0);
  });
});
