import { assertAtRuntime } from "#src/shared/asserts.ts";
import type { MdRow } from "#src/shared/types.ts";
import { isExternalUrl } from "#src/shared/utils.ts";
import {
  anchorMdCursor,
  clampCursorToViewport,
  findMdCursor,
  moveMdCursor,
  reversedFindMotion,
  screenCursorAtPoint,
  scrollAnchorOf,
  toMdCursor,
  toScreenCursor,
  type FindMotion,
  type MdCursor,
  type MdPosition,
  type Motion,
  type ScreenCursor,
} from "#src/client/cursor.ts";
import {
  revealViewport,
  scrollTopForAnchor,
  snapScrollOffset,
  type Point,
  type ScreenGeometry,
  type ScreenRow,
} from "#src/client/geometry.ts";
import {
  isIgnoredPress,
  keyLabel,
  resolveKey,
  type KeyPress,
  type KeyResolution,
} from "#src/client/keys.ts";
import { linkAt } from "#src/client/links.ts";

const DRAG_THRESHOLD = 4;
const NO_LINK_MESSAGE = "no link under cursor";
const NO_PREVIOUS_FIND_MESSAGE = "no previous find";
const ELLIPSIS = "…";

function noMatchMessage(char: string): string {
  return `no "${char}" on line`;
}

export interface LastFind {
  char: string;
  motion: FindMotion;
}

export interface GridState {
  mdCursor: MdCursor | null;
  pointerDown: Point | null;
  pending: string;
  message: string | null;
  lastFind: LastFind | null;
}

export interface GridContext {
  mdRows: MdRow[];
  screenRows: ScreenRow[];
  geometry: ScreenGeometry;
  scrollTop: number;
}

export type GridAction =
  | { type: "press"; press: KeyPress; repeat: boolean; context: GridContext }
  | { type: "scroll-settled"; context: GridContext }
  | { type: "reflow"; context: GridContext }
  | { type: "pointer-down"; point: Point }
  | { type: "click"; point: Point; context: GridContext }
  | { type: "cursor-mode"; mdCursor: MdCursor | null };

export type GridEffect =
  | { type: "snap-scroll"; scrollTop: number }
  | { type: "scroll-to-row"; topScreenRow: number }
  | { type: "assign"; route: string }
  | { type: "open-external"; url: string }
  | { type: "toggle-theme" }
  | { type: "persist-cursor"; mdCursor: MdCursor }
  | { type: "persist-top"; top: MdPosition }
  | GlideCursorEffect;

export interface GlideCursorEffect {
  type: "glide-cursor";
  from: ScreenCursor;
  to: ScreenCursor;
}

export interface StatusWidths {
  rowWidth: number;
  colWidth: number;
}

export function initialState(options: {
  mdCursor: MdCursor | null;
}): GridState {
  return {
    mdCursor: options.mdCursor,
    pointerDown: null,
    pending: "",
    message: null,
    lastFind: null,
  };
}

export function reducer(state: GridState, action: GridAction): GridState {
  switch (action.type) {
    case "press":
      return unchanged(state, pressState(state, action));
    case "scroll-settled":
      return unchanged(state, scrollSettledState(state, action.context));
    case "reflow":
      return unchanged(state, reflowState(state, action.context));
    case "pointer-down":
      return {
        mdCursor: state.mdCursor,
        pointerDown: action.point,
        pending: state.pending,
        message: state.message,
        lastFind: state.lastFind,
      };
    case "click":
      return unchanged(state, clickState(state, action));
    case "cursor-mode":
      return unchanged(state, cursorModeState(state, action.mdCursor));
  }
}

export function effectsOf(
  previous: GridState,
  action: GridAction,
  next: GridState,
): GridEffect[] {
  const effects = actionEffects(previous, action, next);

  if (previous.mdCursor === null || next.mdCursor === null) return effects;
  if (sameCursor(previous.mdCursor, next.mdCursor)) return effects;

  return [...effects, { type: "persist-cursor", mdCursor: next.mdCursor }];
}

export function interruptsGlide(action: GridAction): boolean {
  return (
    action.type === "press" ||
    action.type === "click" ||
    action.type === "reflow" ||
    action.type === "cursor-mode"
  );
}

export function selectPressHandled(state: GridState, press: KeyPress): boolean {
  if (state.mdCursor === null || isIgnoredPress(press)) return false;

  const label = keyLabel(press);
  const resolution = resolveKey({ pending: state.pending, label });

  return (
    resolution.kind === "motion" ||
    isFindResolution(resolution) ||
    resolution.kind === "action" ||
    resolution.kind === "cancelled"
  );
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
  options: { route: string; widths: StatusWidths; cols: number | null },
): string {
  if (state.message !== null) return state.message;

  const suffix = statusSuffix(state, options.widths);
  const routeBudget =
    options.cols === null
      ? null
      : options.cols - suffix.length - state.pending.length;

  return `${trimmedRoute(options.route, routeBudget)}${suffix}`;
}

function statusSuffix(state: GridState, widths: StatusWidths): string {
  if (state.mdCursor === null) return "";

  const row = String(state.mdCursor.mdRow + 1).padStart(widths.rowWidth, " ");
  const col = String(state.mdCursor.mdCol + 1).padEnd(widths.colWidth, " ");

  return `  ${row}:${col}  NORMAL`;
}

function trimmedRoute(route: string, budget: number | null): string {
  if (budget === null || route.length <= budget) return route;
  if (budget <= 0) return "";

  return `${route.slice(0, budget - 1)}${ELLIPSIS}`;
}

type PressDecision =
  | { kind: "ignored" }
  | {
      kind: "normal";
      label: string;
      settled: Settlement;
      resolution: KeyResolution;
      repeat: boolean;
    };

function pressDecision(
  state: GridState,
  action: { press: KeyPress; repeat: boolean; context: GridContext },
): PressDecision {
  const mdCursor = state.mdCursor;
  assertAtRuntime(mdCursor !== null);

  if (isIgnoredPress(action.press)) return { kind: "ignored" };

  const label = keyLabel(action.press);

  return {
    kind: "normal",
    label,
    settled: settleCursor(mdCursor, action.context),
    resolution: resolveKey({ pending: state.pending, label }),
    repeat: action.repeat,
  };
}

function pressState(
  state: GridState,
  action: { press: KeyPress; repeat: boolean; context: GridContext },
): GridState {
  if (state.mdCursor === null) return state;

  const decision = pressDecision(state, action);

  if (decision.kind === "ignored") return state;

  const { settled, resolution, repeat } = decision;

  if (resolution.kind === "pending") {
    return {
      mdCursor: settled.mdCursor,
      pointerDown: state.pointerDown,
      pending: resolution.pending,
      message: null,
      lastFind: state.lastFind,
    };
  }

  if (resolution.kind === "unmatched") {
    return {
      mdCursor: settled.mdCursor,
      pointerDown: state.pointerDown,
      pending: "",
      message: resolution.message,
      lastFind: state.lastFind,
    };
  }

  if (resolution.kind === "action") {
    if (repeat) {
      return {
        mdCursor: settled.mdCursor,
        pointerDown: state.pointerDown,
        pending: "",
        message: null,
        lastFind: state.lastFind,
      };
    }

    if (resolution.action === "follow-link") {
      const target = linkAt(action.context.mdRows, {
        mdCursor: settled.mdCursor,
      });

      return {
        mdCursor: settled.mdCursor,
        pointerDown: state.pointerDown,
        pending: "",
        message: target === undefined ? NO_LINK_MESSAGE : null,
        lastFind: state.lastFind,
      };
    }

    return {
      mdCursor: settled.mdCursor,
      pointerDown: state.pointerDown,
      pending: "",
      message: null,
      lastFind: state.lastFind,
    };
  }

  if (resolution.kind === "cancelled") {
    return {
      mdCursor: settled.mdCursor,
      pointerDown: state.pointerDown,
      pending: "",
      message: null,
      lastFind: state.lastFind,
    };
  }

  if (isFindResolution(resolution)) {
    const find = findRequest({ resolution, lastFind: state.lastFind });

    if (find === null) {
      return {
        mdCursor: settled.mdCursor,
        pointerDown: state.pointerDown,
        pending: "",
        message: NO_PREVIOUS_FIND_MESSAGE,
        lastFind: state.lastFind,
      };
    }

    const found = findMdCursor({
      mdRows: action.context.mdRows,
      screenRows: action.context.screenRows,
      mdCursor: settled.mdCursor,
      motion: find.motion,
      char: find.char,
      count: find.count,
      repeat: resolution.kind === "repeat-find",
    });

    return {
      mdCursor: found ?? settled.mdCursor,
      pointerDown: state.pointerDown,
      pending: "",
      message: found === null ? noMatchMessage(find.char) : null,
      lastFind: find.lastFind,
    };
  }

  const viewport = {
    topScreenRow: settled.topScreenRow,
    rows: action.context.geometry.rows,
  };

  return {
    mdCursor: moveMdCursor({
      mdRows: action.context.mdRows,
      screenRows: action.context.screenRows,
      mdCursor: settled.mdCursor,
      motion: resolution.motion,
      viewport,
      count: resolution.count,
    }),
    pointerDown: state.pointerDown,
    pending: "",
    message: null,
    lastFind: state.lastFind,
  };
}

interface ClickTarget {
  mdCursor: MdCursor;
  filler: boolean;
}

type ClickDecision =
  | { kind: "blocked" }
  | { kind: "outside"; settled: Settlement }
  | { kind: "coarse"; effects: GridEffect[]; target: ClickTarget | null }
  | { kind: "placed"; settled: Settlement; target: ClickTarget };

function clickDecision(
  state: GridState,
  action: { point: Point; context: GridContext },
): ClickDecision {
  if (isDrag(state.pointerDown, action.point)) return { kind: "blocked" };

  if (state.mdCursor === null) {
    const snapped = snapScroll(action.context);

    return {
      kind: "coarse",
      effects: snapped.effects,
      target: clickTargetAt(action, snapped.scrollTop),
    };
  }

  const settled = settleCursor(state.mdCursor, action.context);
  const target = clickTargetAt(action, settled.scrollTop);

  return target === null
    ? { kind: "outside", settled }
    : { kind: "placed", settled, target };
}

function clickTargetAt(
  action: { point: Point; context: GridContext },
  scrollTop: number,
): ClickTarget | null {
  const clicked = screenCursorAtPoint(action.context.screenRows, {
    point: action.point,
    scrollTop,
    geometry: action.context.geometry,
  });
  if (clicked === null) return null;

  const screenRow = action.context.screenRows[clicked.screenRow];
  assertAtRuntime(screenRow !== undefined);

  return {
    mdCursor: toMdCursor(action.context.screenRows, {
      screenCursor: clicked,
    }),
    filler: clicked.screenCol >= screenRow.usedCols,
  };
}

function clickState(
  state: GridState,
  action: { point: Point; context: GridContext },
): GridState {
  const decision = clickDecision(state, action);

  if (decision.kind === "blocked" || decision.kind === "coarse") {
    return {
      mdCursor: state.mdCursor,
      pointerDown: null,
      pending: state.pending,
      message: state.message,
      lastFind: state.lastFind,
    };
  }

  if (decision.kind === "outside") {
    return {
      mdCursor: decision.settled.mdCursor,
      pointerDown: null,
      pending: state.pending,
      message: state.message,
      lastFind: state.lastFind,
    };
  }

  return {
    mdCursor: decision.target.mdCursor,
    pointerDown: null,
    pending: "",
    message: state.message,
    lastFind: state.lastFind,
  };
}

function scrollSettledState(state: GridState, context: GridContext): GridState {
  if (state.mdCursor === null) return state;

  return withMdCursor(state, settleCursor(state.mdCursor, context).mdCursor);
}

function reflowState(state: GridState, context: GridContext): GridState {
  if (state.mdCursor === null) return state;

  return withMdCursor(
    state,
    anchorMdCursor(context.screenRows, { mdCursor: state.mdCursor }),
  );
}

function withMdCursor(state: GridState, mdCursor: MdCursor): GridState {
  return {
    mdCursor,
    pointerDown: state.pointerDown,
    pending: state.pending,
    message: state.message,
    lastFind: state.lastFind,
  };
}

function cursorModeState(
  state: GridState,
  mdCursor: MdCursor | null,
): GridState {
  return {
    mdCursor,
    pointerDown: null,
    pending: "",
    message: null,
    lastFind: state.lastFind,
  };
}

function actionEffects(
  previous: GridState,
  action: GridAction,
  next: GridState,
): GridEffect[] {
  switch (action.type) {
    case "press":
      return pressEffects(previous, action, next);
    case "scroll-settled":
      return scrollSettledEffects(previous, action.context);
    case "reflow":
      return next.mdCursor === null
        ? snapScroll(action.context).effects
        : reflowEffects(action.context, { mdCursor: next.mdCursor });
    case "pointer-down":
      return [];
    case "click":
      return clickEffects(previous, action);
    case "cursor-mode":
      return [];
  }
}

function pressEffects(
  previous: GridState,
  action: { press: KeyPress; repeat: boolean; context: GridContext },
  next: GridState,
): GridEffect[] {
  if (previous.mdCursor === null || next.mdCursor === null) return [];

  const decision = pressDecision(previous, action);

  if (decision.kind === "ignored") return [];

  const { settled, resolution, repeat } = decision;
  const effects: GridEffect[] = [...settled.effects];

  if (resolution.kind === "action" && !repeat) {
    if (resolution.action === "toggle-theme") {
      effects.push({ type: "toggle-theme" });
    }

    if (resolution.action === "follow-link") {
      const target = linkAt(action.context.mdRows, { mdCursor: next.mdCursor });

      if (target !== undefined) effects.push(followEffect(target));
    }
  }

  if (resolution.kind === "motion") {
    const scrolled = scrollMotionEffect(action.context, {
      motion: resolution.motion,
      mdCursor: next.mdCursor,
      topScreenRow: settled.topScreenRow,
    });

    if (scrolled !== null) effects.push(scrolled);
  }

  if (resolution.kind === "motion" || isFindResolution(resolution)) {
    const revealed = revealEffect(action.context, {
      mdCursor: next.mdCursor,
      topScreenRow: settled.topScreenRow,
    });

    if (revealed !== null) effects.push(revealed);

    const glided = glideEffect(action.context, {
      from: settled.mdCursor,
      to: next.mdCursor,
    });

    if (glided !== null) effects.push(glided);
  }

  return effects;
}

function scrollMotionEffect(
  context: GridContext,
  options: { motion: Motion; mdCursor: MdCursor; topScreenRow: number },
): GridEffect | null {
  const anchor = scrollAnchorOf(options.motion);
  if (anchor === null) return null;
  if (context.screenRows.length === 0) return null;

  const cursorScreenRow = toScreenCursor(context.screenRows, {
    mdCursor: options.mdCursor,
  }).screenRow;
  const topScreenRow = scrollTopForAnchor({
    anchor,
    cursorScreenRow,
    rows: context.geometry.rows,
    screenRowCount: context.screenRows.length,
  });

  return topScreenRow === options.topScreenRow
    ? null
    : { type: "scroll-to-row", topScreenRow };
}

function glideEffect(
  context: GridContext,
  options: { from: MdCursor; to: MdCursor },
): GlideCursorEffect | null {
  if (context.screenRows.length === 0) return null;

  const from = toScreenCursor(context.screenRows, { mdCursor: options.from });
  const to = toScreenCursor(context.screenRows, { mdCursor: options.to });

  if (from.screenRow === to.screenRow && from.screenCol === to.screenCol) {
    return null;
  }

  return { type: "glide-cursor", from, to };
}

function clickEffects(
  previous: GridState,
  action: { point: Point; context: GridContext },
): GridEffect[] {
  const decision = clickDecision(previous, action);

  if (decision.kind === "blocked") return [];
  if (decision.kind === "outside") return decision.settled.effects;

  const effects =
    decision.kind === "coarse" ? decision.effects : decision.settled.effects;
  const { target } = decision;

  if (target === null || target.filler) return effects;

  const link = linkAt(action.context.mdRows, { mdCursor: target.mdCursor });

  return link === undefined ? effects : [...effects, followEffect(link)];
}

interface Settlement {
  mdCursor: MdCursor;
  topScreenRow: number;
  scrollTop: number;
  effects: GridEffect[];
}

interface SnappedScroll {
  topScreenRow: number;
  scrollTop: number;
  effects: GridEffect[];
}

function scrollSettledEffects(
  state: GridState,
  context: GridContext,
): GridEffect[] {
  if (state.mdCursor === null) return snapScroll(context).effects;

  const settled = settleCursor(state.mdCursor, context);
  const screenRow = context.screenRows[settled.topScreenRow];
  if (screenRow === undefined) return settled.effects;

  return [
    ...settled.effects,
    {
      type: "persist-top",
      top: { mdRow: screenRow.fromMdRow, mdCol: screenRow.fromMdCol },
    },
  ];
}

function snapScroll(context: GridContext): SnappedScroll {
  const snapped = snapScrollOffset(context.scrollTop, {
    cellH: context.geometry.cellH,
  });

  return {
    topScreenRow: snapped.topScreenRow,
    scrollTop: snapped.scrollTop,
    effects:
      snapped.scrollTop === context.scrollTop
        ? []
        : [{ type: "snap-scroll", scrollTop: snapped.scrollTop }],
  };
}

function settleCursor(mdCursor: MdCursor, context: GridContext): Settlement {
  const snapped = snapScroll(context);

  if (context.screenRows.length === 0) {
    return {
      mdCursor,
      topScreenRow: snapped.topScreenRow,
      scrollTop: snapped.scrollTop,
      effects: snapped.effects,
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
    effects: snapped.effects,
  };
}

function reflowEffects(
  context: GridContext,
  options: { mdCursor: MdCursor },
): GridEffect[] {
  const snapped = snapScroll(context);
  const revealed = revealEffect(context, {
    mdCursor: options.mdCursor,
    topScreenRow: snapped.topScreenRow,
  });

  return revealed === null ? snapped.effects : [...snapped.effects, revealed];
}

function revealEffect(
  context: GridContext,
  options: { mdCursor: MdCursor; topScreenRow: number },
): GridEffect | null {
  if (context.screenRows.length === 0) return null;

  const viewport = {
    topScreenRow: options.topScreenRow,
    rows: context.geometry.rows,
  };
  const revealed = revealViewport(viewport, {
    cursorScreenRow: toScreenCursor(context.screenRows, {
      mdCursor: options.mdCursor,
    }).screenRow,
  });

  return revealed.topScreenRow === viewport.topScreenRow
    ? null
    : { type: "scroll-to-row", topScreenRow: revealed.topScreenRow };
}

function followEffect(target: string): GridEffect {
  return isExternalUrl(target)
    ? { type: "open-external", url: target }
    : { type: "assign", route: target };
}

function isDrag(start: Point | null, end: Point): boolean {
  if (start === null) return false;

  return (
    Math.abs(end.x - start.x) > DRAG_THRESHOLD ||
    Math.abs(end.y - start.y) > DRAG_THRESHOLD
  );
}

function sameCursor(a: MdCursor | null, b: MdCursor | null): boolean {
  if (a === null || b === null) return a === b;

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
    sameLastFind(a.lastFind, b.lastFind)
  );
}

type FindResolution = Extract<
  KeyResolution,
  { kind: "find" } | { kind: "repeat-find" }
>;

interface FindRequest {
  motion: FindMotion;
  char: string;
  count: number;
  lastFind: LastFind;
}

function isFindResolution(
  resolution: KeyResolution,
): resolution is FindResolution {
  return resolution.kind === "find" || resolution.kind === "repeat-find";
}

function findRequest(options: {
  resolution: FindResolution;
  lastFind: LastFind | null;
}): FindRequest | null {
  const { resolution, lastFind } = options;

  if (resolution.kind === "find") {
    return {
      motion: resolution.motion,
      char: resolution.char,
      count: resolution.count,
      lastFind: { char: resolution.char, motion: resolution.motion },
    };
  }
  if (lastFind === null) return null;

  return {
    motion: resolution.reverse
      ? reversedFindMotion(lastFind.motion)
      : lastFind.motion,
    char: lastFind.char,
    count: resolution.count,
    lastFind,
  };
}

function sameLastFind(a: LastFind | null, b: LastFind | null): boolean {
  if (a === null || b === null) return a === b;

  return a.char === b.char && a.motion === b.motion;
}

function unchanged(previous: GridState, next: GridState): GridState {
  return sameState(previous, next) ? previous : next;
}
