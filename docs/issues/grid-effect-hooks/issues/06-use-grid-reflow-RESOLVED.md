# 06: Extract useGridReflow

Blocked by: none

## What to build

The **Layout effect** flush leaves `Grid` for its own hook: the effect that hands the layout store its two callbacks — re-measuring the row heights through the virtualizer and revealing the **MdCursor** by dispatching a **Reflow** — and skips the flush while the help dialog is open.

The reveal decision becomes a pure exported function: given the **Grid** context, it yields the **Reflow** action, or nothing when there is no context to reflow against.

## Acceptance criteria

- [ ] the flush effect lives in the hook, and `Grid` no longer builds the measure and reveal callbacks inline
- [ ] a pure exported function turns a **Grid** context into the **Reflow** action, and yields nothing when there is none
- [ ] the flush still receives both callbacks: the row-height re-measure and the cursor reveal
- [ ] an open help dialog still skips the flush, and the dependency array is carried over unchanged
- [ ] node tests cover the context-to-action case and the no-context case, plus the flush reporting both callbacks to an injected layout store and skipping them while help is open
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid and help specs pass
