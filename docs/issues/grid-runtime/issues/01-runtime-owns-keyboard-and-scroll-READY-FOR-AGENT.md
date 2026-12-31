# 01: the Grid runtime owns the keyboard and the scroll

**What to build:** `src/client/grid-runtime.ts`, created once per grid from its options object, that attaches the `keydown` listener and the scroll listeners (settle on `scrollend` or after the idle timer, end the **Glide** on a wheel or touch) and exposes `attach`, `detach` and a store-shaped snapshot. `Grid` uses it for the keyboard and the scroll; `use-grid-keyboard.ts` and `use-grid-scroll.ts` are deleted with their test files. Nothing a visitor sees changes.

**Blocked by:** None (can start immediately)

- [ ] The runtime takes one options object (DOM handles, `mdRows`, browser collaborators) and exposes `attach`, `detach`, `subscribe`, `getSnapshot`
- [ ] A keypress through the runtime dispatches the `press` **Grid** action and prevents the default exactly as the keyboard hook does today
- [ ] Scroll events settle the **Grid** context on `scrollend` and after the idle timer, and a wheel or touch ends the **Glide**
- [ ] `detach` removes every listener the runtime attached, and a runtime test asserts the fake element has none left
- [ ] A fake browser helper for the runtime's tests lands in `src/server/test-helpers.ts`
- [ ] `use-grid-keyboard.ts`, `use-grid-scroll.ts` and their test files are deleted; the behaviour they pinned is asserted through the runtime
- [ ] The Playwright specs pass unchanged

## Comments
