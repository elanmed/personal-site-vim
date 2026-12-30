import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GridAction, GridContext } from "#src/client/grid-state.ts";
import { gridReflow, reflowAction } from "#src/client/use-grid-reflow.ts";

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

describe("#reflowAction", () => {
  it("turns a grid context into the reflow action", () => {
    assert.deepEqual(reflowAction(CONTEXT), {
      type: "reflow",
      context: CONTEXT,
    });
  });

  it("yields nothing when there is no context", () => {
    assert.equal(reflowAction(null), null);
  });
});

interface ReflowScroll {
  scrollTop: number;
}

interface ReflowScene {
  calls: string[];
  revealed: boolean[];
  dispatched: GridAction[];
}

interface ReflowSceneOptions {
  context?: GridContext | null;
  scroll?: ReflowScroll | null;
}

function reflowScene(options: ReflowSceneOptions = {}): ReflowScene {
  const calls: string[] = [];
  const revealed: boolean[] = [];
  const dispatched: GridAction[] = [];

  gridReflow({
    scrollRef: {
      current:
        options.scroll === undefined ? { scrollTop: 40 } : options.scroll,
    },
    contextAt: () =>
      options.context === undefined ? CONTEXT : options.context,
    layoutStore: {
      flush: (effects) => {
        calls.push("flush");
        effects.measure();
        revealed.push(effects.tryRevealCursor());
      },
    },
    measure: () => {
      calls.push("measure");
    },
    dispatch: (action) => {
      dispatched.push(action);
    },
  });

  return { calls, revealed, dispatched };
}

describe("#gridReflow", () => {
  it("hands the layout store a measure and a reveal, and reveals by dispatching the reflow", () => {
    assert.deepEqual(reflowScene(), {
      calls: ["flush", "measure"],
      revealed: [true],
      dispatched: [{ type: "reflow", context: CONTEXT }],
    });
  });

  it("reports no reveal while there is no context yet", () => {
    assert.deepEqual(reflowScene({ context: null }), {
      calls: ["flush", "measure"],
      revealed: [false],
      dispatched: [],
    });
  });

  it("reports no reveal when the scroll element is gone", () => {
    assert.deepEqual(reflowScene({ scroll: null }), {
      calls: ["flush", "measure"],
      revealed: [false],
      dispatched: [],
    });
  });
});
