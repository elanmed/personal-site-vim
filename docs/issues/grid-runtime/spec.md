# Spec: Grid runtime

The domain vocabulary (**Document**, **MdRow**, **ScreenRow**, **ScreenCell**, **ScreenCursor**, **MdCursor**, **Desired column**, **Viewport**, **Row window**, **Grid state**, **Grid effect**, **Layout effect**, **Reflow**, **Glide**, **Visitor**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

The grid's browser seam — the DOM elements, the listeners, the layout effects and the store dispatch — is split across seven `use-*` modules and the 704-line `Grid` component, which no node test can reach.

The [grid-effect-hooks effort](../grid-effect-hooks-RESOLVED/spec.md) pulled one hook out per effect and put the test surface on each hook's exported pure core (its decision 7: the hook itself is a thin wrapper the test never touches). That gave the client seven node-tested pure functions and left the behaviour that actually breaks — which effect runs before which, whether a listener survives a **Reflow**, when the layout store is flushed, what a glide is cancelled by — inside `Grid`'s statement order, where nothing asserts it. A reader following the **Layout effect**'s lifecycle has to hold nine call sites in mind at once, and the first dispatch into `applyRef` runs from a module registered three call sites after the no-op that seeds it.

The seven seams are also shallow in the plain sense. `wireGridLayoutRefresh` takes six injected fields for a thirty-line body; `viewportTopForPointer` is a ternary; `cursorModeAction` is an object literal; `gridScrollSettle` is `contextAt` then `settle`; `useGridCursorMode` is a three-line effect that dispatches one action. About 500 lines across the seven modules are pinned by 1,123 lines of node tests on those pure halves, while the wiring has no node test at all.

The cost is visible in the wiring's shape: seven bespoke structural DOM types — `ScrollBox`, `GlideTarget`, `ScrollTimers`, `AnimationFrames`, `LayoutRefreshObserver`, `DprQuery`, `NoticeEvents` — one rendering of `window` or the scroll element per module, no two alike; thirteen hook call sites in `Grid` carrying roughly forty-five named options, most of them the same four values (`store`, `scrollRef`, `contextAt`, `storage`) handed over again in each bag.

## Solution

One module owns the grid's browser seam: the **Grid runtime**. It is created once per **Document** from the grid's DOM handles, the **Grid state** store, the screen layout store and the browser's collaborators, attaches the keyboard, the scroll listeners and settle, the layout refresh, the scroll restore, the reflow flush, the cursor-mode dispatch and the effect application itself — in the order it alone knows — and exposes a small interface: `attach`, `detach`, and a store-shaped snapshot the grid renders from.

`Grid` becomes a view over that snapshot: it renders the **Row window**, the status line, the progress bar, the **Notice** and the **Glide** overlay, and hands clicks to the runtime. The seven hook modules' pure cores become internal to the runtime; the seven DOM adapters become one; the runtime's node tests drive the wiring with a fake browser instead of a real one.

Nothing a visitor sees changes.

## User Stories

1. As a developer reading `Grid`, I want to see it render a snapshot and call `attach`, so that I can find the component's behaviour without holding nine effect call sites in mind.
2. As a developer, I want the order the effects run in written down in one module, so that a **Reflow** or a restored **ScreenCursor** cannot break by an unrelated move.
3. As a developer, I want the DOM ↔ **Grid state** wiring testable in `node --test`, so that a regression in listener lifetime fails there rather than only in a browser.
4. As a developer, I want one fake browser — elements, timers, frames, observers, media queries, storage — instead of seven structural DOM types, so that a wiring test is one helper call.
5. As a developer, I want a keypress to reach the store through the runtime in a node test and to assert the **Grid state** and the **Grid effect** list that follow, so that the seam has a test surface.
6. As a developer, I want the **Glide** to be a value in the runtime's snapshot, so that the interrupting-action rule is not a callback between two modules.
7. As a developer, I want the pending reveal of the **Layout effect** flushed by the module that knows when the **ScreenRows** were re-wrapped, so that the layout store's pending flag needs no owner in the view.
8. As a developer, I want the storage writes, the theme toggle and the link follows to stay injected collaborators, so that the runtime's tests use fakes and the client bundle reads `window` in one place.
9. As a developer, I want the runtime to publish the **Row window** and the top **ScreenRow**, so that the grid stops reading `scrollRef.current` and stops computing them itself.
10. As a developer, I want the runtime to detach every listener on unmount, so that nothing outlives the grid.
11. As a developer, I want the tests that pinned one-line pure helpers replaced by tests at the runtime's interface, so that the suite describes behaviour rather than plumbing.
12. As a developer, I want the geometry, cursor, **Grid state** and keymap modules to stay exactly as they are and tested where they are, so that this effort does not re-open settled work.
13. As a visitor, I want scrolling, keys, clicks, hover, **Glide**, restore and **Reflow** to behave exactly as before.
14. As a reviewer, I want each ticket to land with the suite green on its own, so that any one of them can be reviewed or reverted in isolation.

## Implementation Decisions

1. **One module: `src/client/grid-runtime.ts`.** Created once per grid from a single options object: the DOM handles (container, scroll, probe), `mdRows`, and the browser collaborators (storage or **Visitor**, media queries, timers, animation frames, reduced motion, link browser, theme root). It exposes `attach()`, `detach()`, and a store-shaped snapshot (`subscribe`, `getSnapshot`) so `Grid` keeps its single `useSyncExternalStore` call.
2. **Three stores collapse into one snapshot.** The **Grid state** store, the screen layout store and the **Row window** state are created and held by the runtime; the snapshot carries what `Grid` renders: `layout` (geometry and **ScreenRows**), `scrollTop`, `rowWindow`, `topRow`, `mdCursor`, `pending`, `message`, `glide`, and the selected status text.
3. **The effect order is stated once, in the runtime.** Restore the **MdCursor** and the **Viewport**'s top **ScreenRow** before the first **Reflow**; flush the layout store's pending reveal after the re-wrapped **ScreenRows**; run the scroll settle in the layout effect; attach the keyboard listener and the cursor-mode dispatch at `attach`. The order is a comment and a list in one file, and a runtime test asserts it.
4. **One fake browser, internal.** The seven structural DOM types (`ScrollBox`, `GlideTarget`, `ScrollTimers`, `AnimationFrames`, `LayoutRefreshObserver`, `DprQuery`, `NoticeEvents`) become one options shape describing the handful of browser services the runtime touches; its tests construct one fake from a helper in `src/server/test-helpers.ts`.
5. **`Glide` joins the snapshot.** The runtime owns the glide value: an interrupting action clears it, a landed glide clears itself through a runtime method, and the view renders the overlay from the snapshot.
6. **`gridContext` folds into the runtime.** Reading a **Grid** context from the scroll element is the runtime's internal step, not a module the view calls.
7. **The view keeps the view.** `RowViews`, `RowView`, `ScreenCellSpan`, the status line, the progress bar, the **Notice** element, the glide overlay and the `data-*` attributes stay in `Grid.tsx`.
8. **Tests: replace, don't layer.** Each `use-*.test.ts` file goes with the module it pins; the behaviour it covered is asserted through the runtime's interface. `geometry.test.ts`, `cursor.test.ts`, `grid-state.test.ts`, `keys.test.ts`, `links.test.ts`, `glide.test.ts`, `notice.test.ts`, `theme.test.ts`, `visitor.test.ts` and the shared suites stay untouched.
9. **No new dependency, no DOM shim, no testing library.** The fake browser is plain objects, matching the existing injected-options precedent (`{ matchMedia }`, `{ storage }`).
10. **The **Visitor** is a collaborator, not a rebuild.** The visitor effort ([visitor](../visitor-RESOLVED/spec.md)) owns the pointer decision and the four persisted facts; the runtime asks it and does not re-check a pointer mode of its own.
11. **No behavioural change.** Keymaps, scroll settlement, hover, focus, restore, **Reflow**, **Glide** and persistence behave exactly as they do today.

## Testing Decisions

- A good test drives the runtime's interface and asserts observable outcomes: which listeners were attached and removed, the **Grid state** that follows an action, the **Grid effect** list, what was written to storage, and the snapshot `Grid` would render. No test asserts that a hook was called or reads the runtime's internals.
- The seam is the runtime's interface, with one fake browser. A test attaches the runtime to fake elements, dispatches a keypress or a scroll event, and asserts the snapshot and the effects — the same events `Grid` and the Playwright specs drive today.
- The fake browser is one helper (elements, timers, frames, observers, media queries, storage) under `src/server/test-helpers.ts`, since more than one client test file uses it.
- The existing Playwright specs stay as the acceptance test that nothing a visitor sees moved: scroll settlement, cursor movement, **Reflow** on resize, **Glide**, the progress bar and the **Notice**.
- Tests to delete, per replace-don't-layer: the six `use-grid-*.test.ts` files that pin a pure helper a ticket absorbs, and any case that asserted on a value only an internal step produced.

## Out of Scope

- Any change to the **Grid state** reducer, the **Grid effect** list, the geometry module, the cursor module or the keymap.
- A DOM shim, jsdom, a testing library, or a second test tier.
- Rewriting the Playwright specs; they are the acceptance test as they stand.
- The view's styling, the progress bar's colour, the **Notice**'s copy.
- A general-purpose event-handling module for the rest of the client.

## Further Notes

- Supersedes decision 7 of the [grid-effect-hooks effort](../grid-effect-hooks-RESOLVED/spec.md): the pure core stops being the test surface on its own, because the hook wrapper carrying the behaviour becomes reachable.
- Blocks nothing else; the [visitor effort](../visitor-RESOLVED/spec.md) is a prerequisite for tickets 02 and 03, which read the visitor's answers rather than a `coarsePointer` flag.
- The deletions are mechanical per ticket: each one moves its module's logic into the runtime, deletes the module and its test file, and adds runtime cases.
