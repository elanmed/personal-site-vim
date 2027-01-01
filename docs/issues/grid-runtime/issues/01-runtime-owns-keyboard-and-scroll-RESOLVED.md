# 01: the Grid runtime owns the keyboard and the scroll

**What to build:** `src/client/grid-runtime.ts`, created once per grid from its options object, that attaches the `keydown` listener and the scroll listeners (settle on `scrollend` or after the idle timer, end the **Glide** on a wheel or touch) and exposes `attach`, `detach` and a store-shaped snapshot. `Grid` uses it for the keyboard and the scroll; `use-grid-keyboard.ts` and `use-grid-scroll.ts` are deleted with their test files. Nothing a visitor sees changes.

**Blocked by:** None (can start immediately)

- [x] The runtime takes one options object (DOM handles, `mdRows`, browser collaborators) and exposes `attach`, `detach`, `subscribe`, `getSnapshot`
- [x] A keypress through the runtime dispatches the `press` **Grid** action and prevents the default exactly as the keyboard hook does today
- [x] Scroll events settle the **Grid** context on `scrollend` and after the idle timer, and a wheel or touch ends the **Glide**
- [x] `detach` removes every listener the runtime attached, and a runtime test asserts the fake element has none left
- [x] A fake browser helper for the runtime's tests lands in `src/server/test-helpers.ts`
- [x] `use-grid-keyboard.ts`, `use-grid-scroll.ts` and their test files are deleted; the behaviour they pinned is asserted through the runtime
- [x] The Playwright specs pass unchanged

## Comments

`useGridRowWindow` and `subscribeScrollTop` lived in `use-grid-scroll.ts` but belong to ticket 04, so they moved verbatim to `use-grid-row-window.ts` with the `#subscribeScrollTop` cases. `use-grid-cursor-mode.ts` and `use-grid-reflow.ts` now take a `dispatch` callback rather than the `GridStore`, since the runtime owns the store. `Grid` attaches on mount and on a layout change only — `mdCursor` in the attach deps would settle the scroll on every cursor move, which the deleted layout effect did not do under the React Compiler's memoization of `contextAt`.

The Playwright suite has 81 failures at HEAD in this snapshot (content drift); the branch's failure set is identical to the baseline's, so nothing a visitor sees moved.
