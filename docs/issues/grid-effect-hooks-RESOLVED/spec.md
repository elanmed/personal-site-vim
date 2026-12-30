# Spec: Grid's effects as custom hooks

The domain vocabulary (**Document**, **MdRow**, **ScreenRow**, **ScreenCursor**, **MdCursor**, **Grid state**, **Grid effect**, **Layout effect**, **Reflow**, **Route**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

`Grid` is one component body of several hundred lines. Ten `useEffect`/`useLayoutEffect` blocks sit interleaved with the layout store, the grid store, the virtualizer, the derived cursor memos and the JSX, each with its own guard and dependency array. To follow any one of them — the scroll settle, the `keydown` listener, the reflow flush — a reader has to hold the whole component in their head to work out what it actually depends on.

The effects are also where the untested code lives. `applyEffects`, `snapScroll` and `measureGrid` are defined in the component file and nothing covers them: a browser-free test cannot reach into a component, so those three are exercised only through the Playwright specs.

## Solution

Each effect moves into its own custom hook, in its own file, named after the concern it serves rather than after a React primitive: context derivation, keyboard, scroll, effect application, cursor mode, reflow, layout refresh. Every hook hands its browser globals in as options and exports the pure core of its behaviour, so that core has a `node --test` test like the rest of the client.

`Grid` is left as store wiring, the derived memos, a list of hook calls, and the JSX. Nothing a visitor sees changes: the same keys, scroll settlement, hover, focus and persistence behave exactly as before.

## User Stories

1. As a developer reading `Grid`, I want its effects to be named calls like `useGridScroll` and `useGridKeyboard`, so that I can see what the component does without reading each effect body.
2. As a developer reading `Grid`, I want a hook's file to hold one concern, so that I can open the one I care about instead of scrolling past the others.
3. As a developer, I want the hook's file to hold both the thin hook and the pure logic it reduces to, so that behaviour and wiring are in one place.
4. As a developer, I want the pure core of each hook exported, so that a `node --test` test can assert its behaviour without rendering a component.
5. As a developer, I want browser globals (timers, observers, media queries, storage) to arrive as options, so that a test asserts behaviour with fakes instead of a DOM.
6. As a developer, I want each hook to take a single options object, so that its call site in `Grid` reads as named inputs.
7. As a developer, I want each hook named after its concept, so that `keyboard` and `scroll` appear in `Grid` rather than `useEffect`.
8. As a developer, I want the hook files to sit beside the other client modules with colocated tests, so that nothing about the layout of the codebase changes.
9. As a developer, I want `applyEffects` to move out of the component and take its collaborators as options, so that its effect switch is assertable with fakes.
10. As a developer, I want `snapScroll` and `measureGrid` to join `snapScrollOffset` in the measurement module, so that all the geometry pure functions are tested in one place.
11. As a developer, I want the reduced-motion branch of `snapScroll` to take the flag as an argument, so that both branches are covered by a node test.
12. As a developer, I want `measureGrid` covered for the missing-element case and the probe-measured case, so that the probe arithmetic is pinned.
13. As a developer, I want the shared `contextAt` to have a single home, so that the hooks that need a **Grid** context take it as an option rather than each re-deriving one.
14. As a developer, I want the tiny three-line effects to stay inline, so that the file is not padded with four-line modules.
15. As a developer, I want the `useMemo` derivations to stay in `Grid`, so that the refactor changes only what was asked.
16. As a developer, I want no new runtime dependency and no new test tier, so that the client stays testable with `node --test` alone.
17. As a developer, I want each extraction to land on its own, leaving the suite green, so that any one of them can be reviewed or reverted in isolation.
18. As a reader of a ticket, I want no ticket to depend on another, so that they can be worked in any order.
19. As a visitor, I want scrolling, `keydown` handling, hover, click, help focus and cursor persistence to behave exactly as before, so that the refactor is invisible.
20. As a reviewer, I want the dependency arrays and effect guards preserved as they are, so that a behavioural change cannot hide inside a move.

## Implementation Decisions

1. **Ten effects become seven hooks.** `useGridContext` absorbs the shared `contextAt` callback; `useGridKeyboard` the window `keydown` listener; `useGridScroll` both scroll effects (the `scroll`/`scrollend` listeners and the publish-and-settle-on-change effect, together with `topRow` and `publishTopRow`); `useGridEffectApply` the `applyRef` assignment and the effect switch; `useGridCursorMode` the cursor-mode dispatch on pointer change; `useGridReflow` the layout store flush; `useGridLayoutRefresh` the ResizeObserver, device-pixel-ratio watch and font-ready refresh.
2. **Three tiny effects stay inline**, being three to four lines each: keymaps-seen-on-homepage, focus-on-help-close, and the `data-app-ready` attribute.
3. **Not effects, so not moved:** the three `useSyncExternalStore` subscriptions, the layout store creation, the grid store creation, the virtualizer call, `closeHelp`, the four derived cursor memos, `statusWidths`, and the sub-components (`RowViews`, `RowView`, `ScreenCellSpan`, `HelpDialog`).
4. **Flat, kebab-case, colocated tests.** Hook files sit beside the other client modules as `use-<concern>.ts`, each with a `use-<concern>.test.ts` next to it.
5. **One options object per hook.** Per the repo's signature rule, a hook takes its inputs as a single options object, and returns the values `Grid` needs (such as `topRow` or `contextAt`).
6. **Browser globals are injected options**, following the `{ matchMedia }` / `{ storage }` precedent in the pointer, cursor-storage and help modules: timers, observers, media queries, storage and the link browser arrive as arguments, never read from `window` inside the hook.
7. **Each hook exports its pure core, and the test targets that core.** A hook cannot be rendered in the node-tier suite — there is no DOM shim, no testing library, and the client runs on Redact rather than React — so the test asserts the exported pure function, and the hook itself is a thin wrapper the test never touches. Deployed behaviour stays pinned by the existing Playwright specs.
8. **`contextAt` becomes `useGridContext`'s return value.** The hooks that need a **Grid** context take `contextAt` as an option rather than deriving one.
9. **`applyEffects` moves with the effect-apply hook** and takes its collaborators (link browser, theme toggler, storage, reduced-motion flag) as options instead of reading modules and `window` directly.
10. **`snapScroll` moves to the measurement module** with the reduced-motion flag as an argument, so both its branches are assertable.
11. **`measureGrid` moves to the measurement module**, keeping its null-for-missing-element contract.
12. **`decodeRoute` stays inline** — three lines around a tried `decodeURIComponent`.
13. **No behavioural change.** Effect guards, dependency arrays and dispatch shapes stay as they are; the same keymaps, scroll settlement, hover, focus and persistence results follow.
14. **No new dependencies and no new test tier.**

## Testing Decisions

- A good test drives an exported pure function and asserts its whole result with `deepEqual`, expected values written as literals, per the repo's test style. No test asserts that a hook was called, that a state setter ran, or on any React/Redact plumbing.
- The seams are, in order of preference: the existing measurement module for `measureGrid` and `snapScroll`; a new pure export per hook file for the seven hooks; and the existing Playwright grid, help and homepage specs as the acceptance test that nothing a visitor sees moved.
- Prior art for the shape: the measurement and grid-state node suites (pure function in, expected object out); the injected-options style in the pointer, cursor-storage and help modules; the timer-free fakes used in the existing pointer tests.
- The two wiring-heavy hooks (layout refresh, reflow) are covered through injected fakes: the pure function reports which source asked for a refresh and returns its cleanup, and the test asserts that each source reaches the refresh and that cleanup disconnects.

## Out of Scope

- Extracting the `useMemo` derivations, the store creation, the `useSyncExternalStore` subscriptions, or the JSX sub-components.
- A DOM render harness, jsdom, a testing library, or a second test tier.
- Any change to behaviour, naming or actions in the grid state, the reducer, the effects list, the screen geometry or the keymaps.
- Splitting or reorganising the existing client modules beyond the two moved functions.

## Further Notes

- No ticket blocks another: each extraction is a mechanical move plus a new test file, and each leaves the suite green on its own. The numbering is a suggested reading order, not a dependency chain.
- The two pure relocations (`measureGrid`, `snapScroll`) are the "make the change easy" prefactor for the hooks that use them.
- The hook shells gain no unit tests by design (decision 7); a regression in a hook's wiring is caught by the Playwright specs, which already drive scroll settlement, `keydown`, hover, pointer-down and the help dialog.

