# 05: Extract useGridCursorMode

Blocked by: none

## What to build

The effect that re-dispatches the cursor mode when the pointer changes between coarse and fine leaves `Grid` for its own hook, together with the decision it makes: a coarse pointer disables the **MdCursor**, a fine one restores the stored **MdCursor** clamped to the **Document**.

That decision becomes a pure exported function taking the pointer coarseness, the **Document**'s rows and storage, and returning the cursor-mode action to dispatch.

## Acceptance criteria

- [ ] the cursor-mode dispatch effect lives in the hook, and `Grid` no longer computes the cursor mode inline
- [ ] a coarse pointer yields an action clearing the **MdCursor**; a fine one yields the stored **MdCursor** clamped to the **Document**'s rows
- [ ] an absent or unreadable stored cursor clamps to the start of the **Document**, as before
- [ ] the dependency array is carried over unchanged, so the dispatch happens at the same moments as before
- [ ] node tests cover the coarse case, the fine case with a stored cursor, and the fine case with no stored cursor, asserting the whole action with `deepEqual`
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid specs pass
