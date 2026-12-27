import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { MdRow } from "#src/shared/types.ts";
import { isExternalUrl } from "#src/shared/utils.ts";
import {
  clampCursorToViewport,
  moveMdCursor,
  screenCursorAtPoint,
  toMdCursor,
  toScreenCursor,
  type MdCursor,
} from "#src/client/cursor.ts";
import {
  revealViewport,
  snapScrollOffset,
  type Point,
  type ScreenGeometry,
  type ScreenRow,
} from "#src/client/geometry.ts";
import {
  isIgnoredPress,
  keyLabel,
  resolveHelpKey,
  resolveKey,
  type AppAction,
  type KeyPress,
} from "#src/client/keys.ts";
import { linkAt } from "#src/client/links.ts";

const DRAG_THRESHOLD = 4;
const NO_LINK_MESSAGE = "no link under cursor";

export interface GridState {
  mdCursor: MdCursor;
  pointerDown: Point | null;
  pending: string;
  message: string | null;
  helpOpen: boolean;
}

export interface GridContext {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  geometry: ScreenGeometry;
  scrollTop: number;
}

export type GridAction =
  | { type: "press"; press: KeyPress; repeat: boolean }
  | { type: "scroll-settled" }
  | { type: "pointer-down"; point: Point }
  | { type: "click"; point: Point }
  | { type: "help-closed" };

export type GridEffect =
  | { type: "snap-scroll"; scrollTop: number }
  | { type: "scroll-to-row"; topScreenRow: number }
  | { type: "assign"; route: string }
  | { type: "open-external"; url: string }
  | { type: "toggle-theme" }
  | { type: "persist-cursor"; mdCursor: MdCursor }
  | { type: "mark-help-seen" };

export interface GridReducerResult {
  state: GridState;
  effects: GridEffect[];
  handled: boolean;
}

export interface StatusWidths {
  rowWidth: number;
  colWidth: number;
}

export function initialState(options: {
  mdCursor: MdCursor;
  helpOpen: boolean;
}): GridState {
  return {
    mdCursor: options.mdCursor,
    pointerDown: null,
    pending: "",
    message: null,
    helpOpen: options.helpOpen,
  };
}

export function reducer(
  state: GridState,
  options: { action: GridAction; context: GridContext },
): GridReducerResult {
  const { action, context } = options;
  let outcome: GridReducerResult;

  switch (action.type) {
    case "press":
      outcome = press(state, {
        press: action.press,
        repeat: action.repeat,
        context,
      });
      break;
    case "scroll-settled":
      outcome = scrollSettled(state, context);
      break;
    case "pointer-down":
      outcome = {
        state: {
          mdCursor: state.mdCursor,
          pointerDown: action.point,
          pending: state.pending,
          message: state.message,
          helpOpen: state.helpOpen,
        },
        effects: [],
        handled: false,
      };
      break;
    case "click":
      outcome = click(state, { point: action.point, context });
      break;
    case "help-closed":
      outcome = helpClosed(state);
      break;
  }

  const next = sameState(state, outcome.state) ? state : outcome.state;
  const effects: GridEffect[] = sameCursor(state.mdCursor, next.mdCursor)
    ? outcome.effects
    : [...outcome.effects, { type: "persist-cursor", mdCursor: next.mdCursor }];

  return { state: next, effects, handled: outcome.handled };
}

export function statusWidths(mdRows: MdRow[]): StatusWidths {
  const maxCols = mdRows.reduce((max, line) => Math.max(max, line.length), 1);

  return {
    rowWidth: String(mdRows.length).length,
    colWidth: String(maxCols).length,
  };
}

export function selectStatusText(
  state: GridState,
  options: { route: string; widths: StatusWidths },
): string {
  if (state.message !== null) return state.message;

  const row = String(state.mdCursor.mdRow + 1).padStart(
    options.widths.rowWidth,
    " ",
  );
  const col = String(state.mdCursor.mdCol + 1).padEnd(
    options.widths.colWidth,
    " ",
  );

  return `${options.route}  ${row}:${col}  NORMAL`;
}

function press(
  state: GridState,
  options: { press: KeyPress; repeat: boolean; context: GridContext },
): GridReducerResult {
  const { press: key, repeat, context } = options;

  if (isIgnoredPress(key)) {
    return { state, effects: [], handled: false };
  }

  const label = keyLabel(key);

  if (state.helpOpen) {
    return pressInHelp(
      {
        mdCursor: state.mdCursor,
        pointerDown: state.pointerDown,
        pending: state.pending,
        message: null,
        helpOpen: state.helpOpen,
      },
      { label, repeat },
    );
  }

  const settled = settleScroll(state.mdCursor, context);
  const cleared: GridState = {
    mdCursor: settled.mdCursor,
    pointerDown: state.pointerDown,
    pending: state.pending,
    message: null,
    helpOpen: state.helpOpen,
  };
  const resolution = resolveKey({ pending: state.pending, label });

  if (resolution.kind === "pending") {
    return {
      state: {
        mdCursor: cleared.mdCursor,
        pointerDown: cleared.pointerDown,
        pending: label,
        message: cleared.message,
        helpOpen: cleared.helpOpen,
      },
      effects: settled.effects,
      handled: false,
    };
  }

  if (resolution.kind === "unmatched") {
    return {
      state: {
        mdCursor: cleared.mdCursor,
        pointerDown: cleared.pointerDown,
        pending: "",
        message: resolution.message,
        helpOpen: cleared.helpOpen,
      },
      effects: settled.effects,
      handled: false,
    };
  }

  if (resolution.kind === "action") {
    return pressAction(cleared, {
      action: resolution.action,
      repeat,
      mdRows: context.mdRows,
      effects: settled.effects,
    });
  }

  const viewport = {
    topScreenRow: settled.topScreenRow,
    rows: context.geometry.rows,
  };
  const moved = moveMdCursor({
    mdRows: context.mdRows,
    screenRows: context.screenRows,
    mdCursor: settled.mdCursor,
    motion: resolution.motion,
    viewport,
  });
  const cursorScreenRow = toScreenCursor(context.screenRows, {
    mdCursor: moved,
  }).screenRow;
  const revealed = revealViewport(viewport, { cursorScreenRow });
  const effects: GridEffect[] = [...settled.effects];

  if (revealed.topScreenRow !== viewport.topScreenRow) {
    effects.push({
      type: "scroll-to-row",
      topScreenRow: revealed.topScreenRow,
    });
  }

  return {
    state: {
      mdCursor: moved,
      pointerDown: cleared.pointerDown,
      pending: "",
      message: null,
      helpOpen: cleared.helpOpen,
    },
    effects,
    handled: true,
  };
}

function pressInHelp(
  state: GridState,
  options: { label: string; repeat: boolean },
): GridReducerResult {
  const helpAction = resolveHelpKey(options.label);

  if (helpAction === null) {
    return { state, effects: [], handled: false };
  }

  if (helpAction === "toggle-help" && options.repeat) {
    return { state, effects: [], handled: true };
  }

  return {
    state: {
      mdCursor: state.mdCursor,
      pointerDown: state.pointerDown,
      pending: "",
      message: state.message,
      helpOpen: false,
    },
    effects: [{ type: "mark-help-seen" }],
    handled: true,
  };
}

function pressAction(
  state: GridState,
  options: {
    action: AppAction;
    repeat: boolean;
    mdRows: MdRow[];
    effects: GridEffect[];
  },
): GridReducerResult {
  const { action, repeat, mdRows, effects } = options;
  const cleared: GridState = {
    mdCursor: state.mdCursor,
    pointerDown: state.pointerDown,
    pending: "",
    message: state.message,
    helpOpen: state.helpOpen,
  };

  if (repeat) {
    return { state: cleared, effects, handled: true };
  }

  switch (action) {
    case "close-help":
      return { state: cleared, effects, handled: true };
    case "toggle-theme":
      return {
        state: cleared,
        effects: [...effects, { type: "toggle-theme" }],
        handled: true,
      };
    case "toggle-help":
      return {
        state: {
          mdCursor: state.mdCursor,
          pointerDown: state.pointerDown,
          pending: "",
          message: state.message,
          helpOpen: !state.helpOpen,
        },
        effects,
        handled: true,
      };
    case "follow-link": {
      const target = linkAt(mdRows, { mdCursor: state.mdCursor });

      if (target === undefined) {
        return {
          state: {
            mdCursor: state.mdCursor,
            pointerDown: state.pointerDown,
            pending: "",
            message: NO_LINK_MESSAGE,
            helpOpen: state.helpOpen,
          },
          effects,
          handled: true,
        };
      }

      return {
        state: cleared,
        effects: [...effects, followEffect(target)],
        handled: true,
      };
    }
  }
}

function click(
  state: GridState,
  options: { point: Point; context: GridContext },
): GridReducerResult {
  const { point, context } = options;

  if (state.helpOpen) {
    return { state: releasePointer(state), effects: [], handled: false };
  }

  if (isDrag(state.pointerDown, point)) {
    return { state: releasePointer(state), effects: [], handled: false };
  }

  const settled = settleScroll(state.mdCursor, context);
  const clicked = screenCursorAtPoint(context.screenRows, {
    point,
    scrollTop: settled.scrollTop,
    geometry: context.geometry,
  });

  if (clicked === null) {
    return {
      state: {
        mdCursor: settled.mdCursor,
        pointerDown: null,
        pending: state.pending,
        message: state.message,
        helpOpen: state.helpOpen,
      },
      effects: settled.effects,
      handled: false,
    };
  }

  const screenRow = context.screenRows[clicked.screenRow];
  assertAtRuntime(screenRow !== undefined);

  const next = toMdCursor(context.screenRows, { screenCursor: clicked });
  const placed: GridState = {
    mdCursor: next,
    pointerDown: null,
    pending: "",
    message: state.message,
    helpOpen: state.helpOpen,
  };

  if (clicked.screenCol >= screenRow.usedCols) {
    return { state: placed, effects: settled.effects, handled: false };
  }

  const target = linkAt(context.mdRows, { mdCursor: next });

  if (target === undefined) {
    return { state: placed, effects: settled.effects, handled: false };
  }

  return {
    state: placed,
    effects: [...settled.effects, followEffect(target)],
    handled: false,
  };
}

function scrollSettled(
  state: GridState,
  context: GridContext,
): GridReducerResult {
  const settled = settleScroll(state.mdCursor, context);

  return {
    state: {
      mdCursor: settled.mdCursor,
      pointerDown: state.pointerDown,
      pending: state.pending,
      message: state.message,
      helpOpen: state.helpOpen,
    },
    effects: settled.effects,
    handled: false,
  };
}

function helpClosed(state: GridState): GridReducerResult {
  if (!state.helpOpen && state.pending === "") {
    return { state, effects: [], handled: false };
  }

  return {
    state: {
      mdCursor: state.mdCursor,
      pointerDown: state.pointerDown,
      pending: "",
      message: state.message,
      helpOpen: false,
    },
    effects: [{ type: "mark-help-seen" }],
    handled: false,
  };
}

interface Settlement {
  mdCursor: MdCursor;
  topScreenRow: number;
  scrollTop: number;
  effects: GridEffect[];
}

function settleScroll(mdCursor: MdCursor, context: GridContext): Settlement {
  const snapped = snapScrollOffset(context.scrollTop, {
    cellH: context.geometry.cellH,
  });
  const effects: GridEffect[] = [];

  if (snapped.scrollTop !== context.scrollTop) {
    effects.push({ type: "snap-scroll", scrollTop: snapped.scrollTop });
  }

  if (context.screenRows.length === 0) {
    return {
      mdCursor,
      topScreenRow: snapped.topScreenRow,
      scrollTop: snapped.scrollTop,
      effects,
    };
  }

  return {
    mdCursor: clampCursorToViewport(context.screenRows, {
      mdCursor,
      viewport: {
        topScreenRow: snapped.topScreenRow,
        rows: context.geometry.rows,
      },
    }),
    topScreenRow: snapped.topScreenRow,
    scrollTop: snapped.scrollTop,
    effects,
  };
}

function followEffect(target: string): GridEffect {
  return isExternalUrl(target)
    ? { type: "open-external", url: target }
    : { type: "assign", route: target };
}

function releasePointer(state: GridState): GridState {
  return {
    mdCursor: state.mdCursor,
    pointerDown: null,
    pending: state.pending,
    message: state.message,
    helpOpen: state.helpOpen,
  };
}

function isDrag(start: Point | null, end: Point): boolean {
  if (start === null) return false;

  return (
    Math.abs(end.x - start.x) > DRAG_THRESHOLD ||
    Math.abs(end.y - start.y) > DRAG_THRESHOLD
  );
}

function sameCursor(a: MdCursor, b: MdCursor): boolean {
  return (
    a.mdRow === b.mdRow &&
    a.mdCol === b.mdCol &&
    a.desiredColumn === b.desiredColumn
  );
}

function sameState(a: GridState, b: GridState): boolean {
  return (
    sameCursor(a.mdCursor, b.mdCursor) &&
    a.pointerDown === b.pointerDown &&
    a.pending === b.pending &&
    a.message === b.message &&
    a.helpOpen === b.helpOpen
  );
}
