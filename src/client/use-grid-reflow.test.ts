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
  dispatched: GridAction[];
}

interface ReflowSceneOptions {
  helpOpen?: boolean;
  context?: GridContext | null;
  scroll?: ReflowScroll | null;
}

function reflowScene(options: ReflowSceneOptions = {}): ReflowScene {
  const calls: string[] = [];
  const dispatched: GridAction[] = [];

  gridReflow({
    helpOpen: options.helpOpen === true,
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
        effects.revealCursor();
      },
    },
    measure: () => {
      calls.push("measure");
    },
    dispatch: (action) => {
      dispatched.push(action);
    },
  });

  return { calls, dispatched };
}

describe("#gridReflow", () => {
  it("hands the layout store a measure and a reveal, and reveals by dispatching the reflow", () => {
    assert.deepEqual(reflowScene(), {
      calls: ["flush", "measure"],
      dispatched: [{ type: "reflow", context: CONTEXT }],
    });
  });

  it("skips the flush while help is open", () => {
    assert.deepEqual(reflowScene({ helpOpen: true }), {
      calls: [],
      dispatched: [],
    });
  });

  it("reveals nothing when there is no context yet", () => {
    assert.deepEqual(reflowScene({ context: null }), {
      calls: ["flush", "measure"],
      dispatched: [],
    });
  });

  it("reveals nothing when the scroll element is gone", () => {
    assert.deepEqual(reflowScene({ scroll: null }), {
      calls: ["flush", "measure"],
      dispatched: [],
    });
  });
});
