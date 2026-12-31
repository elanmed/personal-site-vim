# 03: the runtime owns effect application, cursor mode and the glide

**What to build:** the runtime applies the **Grid effects** (snap scroll, scroll to row, assign, open a new tab, toggle the theme, persist the cursor and the top, glide the cursor), dispatches the cursor-mode action when the pointer mode changes, and holds the **Glide** value in its snapshot so an interrupting action clears it. `use-grid-effect-apply.ts` and `use-grid-cursor-mode.ts` are deleted with their test files; `grid-context.ts` folds into the runtime.

**Blocked by:** 01; [visitor 02](../../visitor/issues/02-the-visitor-owns-the-coarse-pointer-policy-READY-FOR-AGENT.md)

- [ ] Every **Grid effect** the reducer's listener produces is applied by the runtime, with the link browser, theme toggle, storage and reduced-motion flag taken as collaborators
- [ ] A reduced-motion visitor snaps the scroll and a fine-pointer visitor eases onto the **Row** boundary
- [ ] The runtime dispatches `cursor-mode` when the pointer mode changes, restoring a **MdCursor** for a fine pointer and clearing it for a coarse one
- [ ] The runtime owns the glide value: an interrupting action clears it, a landed glide clears it through a runtime method, and the snapshot carries it
- [ ] The store listener the reducer's effects need runs inside the runtime, so `Grid` passes no `applyRef`
- [ ] `use-grid-effect-apply.ts`, `use-grid-cursor-mode.ts`, `grid-context.ts` and their test files are deleted
- [ ] The Playwright specs pass unchanged

## Comments
