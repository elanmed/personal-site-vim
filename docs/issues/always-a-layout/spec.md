# Spec: The grid always has a layout

The domain vocabulary (**Document**, **MdRow**, **ScreenRow**, **ScreenCell**, **ScreenCursor**, **MdCursor**, **Viewport**, **Row window**, **Grid state**, **Grid effect**, **Layout effect**, **Reflow**, **Progress bar**, **Route**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

The screen layout store in `src/client/geometry.ts` publishes `ScreenLayout | null`, and `null` means "not measured yet". Nothing else in the client is null for that reason, yet the fact is re-answered everywhere a layout is read. `Grid` answers it thirteen times — `layout === null ? 0 : layout.windowHeight`, `geometry === null ? null : geometry.cols`, `geometry?.cellH ?? 0`, `screenRows ?? NO_SCREEN_ROWS`, `layout === null ? null : <RowViews/>`, and an `if (layout === null) return` above the readiness marker — and five other modules carry a guard for it: `rowWindowForLayout` returns an empty **Row window**, `gridContext` returns `null`, the effect-apply hook returns before applying a **Grid effect**, `restoreScroll` returns `false`, the store's `flush` returns early. `selectStatusText` takes a `cols: number | null` so that "there is no layout" can travel a further module as a nullable width.

Each answer is individually obvious, and that is the trouble: a reader who wants to know what the grid does before it is measured has to collect the answers from six modules, and a change to what an unmeasured grid looks like has to be made thirteen times. The question — what _is_ a layout before the first measurement? — has no owner.

## Solution

The layout store publishes a `ScreenLayout` from the moment it is created. Before the first measurement that layout is the empty one: no **ScreenRows**, a zero geometry, zero heights. The one place that has to know whether the grid has been measured is the store's snapshot, which says so as a field.

The nulls and their ternaries go. `Grid` renders the layout's fields. `snapScrollOffset`, `rowWindowForLayout` and `progressBarFraction` take the empty geometry in their stride, so the top **ScreenRow**, the **Row window** and the **Progress bar** come out of the geometry module as values instead of out of guards in the view. `gridContext` refuses a context because there are no **ScreenRows** to act on. `selectStatusText` takes a width.

Nothing a visitor sees changes.

## User Stories

1. As a developer reading `Grid`, I want to read a field off the layout, so that I do not have to work out what a missing layout would mean in the middle of a render.
2. As a developer, I want one place that says what an unmeasured grid looks like, so that changing it is one edit and not thirteen.
3. As a developer, I want the grid's readiness marker driven by the fact the store publishes, so that "measured" is decided by the layout store rather than re-derived from nullness.
4. As a developer, I want the geometry module to answer for a zero cell height and zero **ScreenRows**, so that `NaN` and a special case cannot reach the top **ScreenRow**.
5. As a developer, I want the **Progress bar**'s absence decided by the geometry module, so that `Grid` stops re-testing the condition `progressBarFraction` already tests.
6. As a developer, I want `selectStatusText` to take its width as a number, so that "unknown width" stops travelling as a nullable argument.
7. As a developer, I want a **Grid** context refused for want of **ScreenRows**, so that the guard states what it is about.
8. As a developer, I want the store's tests to assert the empty layout and the measured fact, so that the seam's contract is pinned where it lives.
9. As a developer, I want the [grid-runtime effort](../grid-runtime/spec.md)'s tickets to work either side of this one, so that the two efforts need no ordering.
10. As a visitor, I want the first frame, the status line, the **Progress bar** and the `data-*` attributes to be exactly what they are today.

## Implementation Decisions

1. **An empty layout is a layout.** `geometry.ts` exports the empty layout: `mdRows` as given, `screenRows: []`, a `ScreenGeometry` of `cellW`, `cellH`, `cols`, `rows`, `gutterCols` all 0, `windowHeight: 0`, `contentHeight: 0`. Same shape as a measured one — nothing can tell the two apart by type.
2. **The store publishes it from creation.** `createScreenLayoutStore({ mdRows })` starts at the empty layout, so every field `Grid` renders before the first measurement is simply that layout's field.
3. **The snapshot carries the measured fact.** The store's snapshot is the layout plus `measured: boolean`, false until the first `refresh` publishes and true after. `Grid`'s readiness effect keys off `measured`, as it keys off `layout !== null` today, so the Playwright suite's `data-app-ready` contract is unchanged.
4. **`getSnapshot` loses its null**, and with it the guards in `rowWindowForLayout`, `gridContext`, the effect-apply hook, `restoreScroll` and the store's `flush`. `restoreScroll`'s own "no **ScreenRows**" check is what carries its refusal.
5. **A zero cell height belongs to the geometry module.** `snapScrollOffset` answers a `cellH` of 0 with `{ topScreenRow: 0, scrollTop: 0 }`, so the top **ScreenRow** is one call in `Grid` and a **Grid** context can never snap to `NaN`.
6. **`progressBarFraction` answers whether there is a bar.** It answers no fraction when the **ScreenRows** fit the **Viewport** — the condition `Grid` pre-checks today — and the view renders the bar off that answer.
7. **`gridContext` refuses for want of ScreenRows.** A context is what keys and clicks act on, and with no **ScreenRows** there is nothing to act on. So the guard is `screenRows.length === 0`, and the effect-apply hook needs no guard of its own: a **Grid effect** only follows an action that had a context.
8. **`selectStatusText` takes `cols: number`.** `trimmedRoute`'s budget becomes a number and loses its `null` arm. The render before the first measurement passes the empty geometry's `cols` of 0; it is a render the browser never paints, because the first measurement runs in the layout effect.
9. **`recomputeScreenLayout` takes a `previous: ScreenLayout`**, the empty layout on the first measurement, and keeps today's answers: against the empty layout `needsRewrap` reports a rewrap (the columns moved from 0) and `didGeometryChange` reports a change, so the first measurement still sets `cursorNeedsScroll` true and wraps the **ScreenRows** exactly as before. `didGeometryChange` stops being exported — `recomputeScreenLayout` is its only caller — and takes a `ScreenGeometry`.
10. **`RowViews` renders unconditionally.** An empty **Row window** produces no rows, so the view's `layout === null ? null : <RowViews/>` goes. The **Glide** overlay's guard loses its layout term and keeps the two values it really tests: the **Glide** and the **ScreenCursor**'s cell.
11. **The layout-null ternaries in `Grid` go; the value-null ones stay.** `mdCursor === null` and `glide === null` are about the visitor and the **Glide**, not about the layout.
12. **No behavioural change.** The wrap, the geometry arithmetic, the **Row window**'s range rule, the motion rules and the keymap are untouched; the Playwright specs stay the acceptance test.
13. **The grid-runtime effort is neither a prerequisite nor a conflict.** Its tickets pass the layout store around: the layout they publish is the non-null layout this spec introduces, and `measured` is a field of the same snapshot.

## Testing Decisions

- The seam is the layout store's interface and the geometry module's pure functions. A good test constructs the store, asserts the snapshot it publishes before any measurement, refreshes it with a measurement and asserts the snapshot after — and never reads a field the store does not publish.
- `geometry.test.ts` gains the empty-layout cases: `rowWindowForLayout` on the empty layout, `snapScrollOffset` on a zero cell height, `progressBarFraction` on a layout whose **ScreenRows** fit the **Viewport**, and `recomputeScreenLayout` against the empty layout.
- Replace, don't layer: the cases that asserted the null snapshot and the null `previous` are replaced by the empty-layout cases, since the contract they pinned — "before the first measurement" — is now the empty layout's.
- `Grid` keeps no node test of its own. Its remaining branches are the value-null ones; the removed ones are pinned by the existing Playwright specs: `data-app-ready`, `data-visible-rows`, `data-cols`, `data-top-row`, the status line and the **Progress bar**.

## Out of Scope

- The wrap, the geometry arithmetic, the **Row window**'s range rule, the cursor's motion rules, the keymap.
- `mdCursor`'s and the **Glide**'s nulls, and the **Visitor**'s.
- The grid-runtime effort's tickets and the modules they delete.
- A general-purpose "absent" type, or a layout that returns an `Option`.

## Further Notes

- The empty layout gives a value to the answer the store's `flush` and `rowWindowForLayout` already give in a guard, so it can be read rather than re-derived.
- Shares `src/client/geometry.ts` with the [search-landing-positions effort](../search-landing-positions/spec.md), which touches `wrap` only; the two are independent.
- Blocks nothing; the grid-runtime tickets can land before or after it.
