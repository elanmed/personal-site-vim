# 22: Cursor-anchored reflow

Blocked by: 11, 17

## What to build

After a reflow the Cursor keeps its logical position and the view settles back onto it, covered end to end in a real browser.

## Acceptance criteria

- [x] the Cursor keeps its logical `(line, col)`, takes its new screen column as the desired column, and scrolls minimally back into view after the virtualizer count updates (§10.5)
- [x] a Playwright spec covers a viewport resize and a `deviceScaleFactor` context (§19.2)

## Comments

- The anchor is grid state: a `reflow` action anchors the Cursor's desired column with `anchorMdCursor` and returns the view's move as the `scroll-to-row` Grid effect motions already use, through one shared `revealEffect`; a mid-Row offset snaps first, as §11.3 asks. Grid dispatches it from the layout store's flush of its `revealCursor` layout effect, which now fires on any geometry change rather than only a rows-only change.
- `scrollToIndex(cursorRow, { align: "auto" })` is gone from that flush. After a reflow the virtualizer's cached scroll rect is stale until the scroll container's own resize is observed, so it computed an off-Row offset; the scroll-end snap then moved the view a Row off, and the settlement clamp moved the Cursor. §11.4's reveal is row-aligned, so the settlement leaves the anchored Cursor alone. Spec §10.5 says so.
- Spec §10.3, §10.5 and §12.1 and GLOSSARY (`Layout effect`, `Desired column`, and a new `Reflow`) record the anchor rule: a reflow sets the desired column to the landed screen column, and a recompute that changes nothing is a no-op.
- Playwright coverage in `e2e/grid.spec.ts`: a viewport resize that keeps the Cursor's logical position and scrolls its new Row minimally into view, a reflow that re-anchors the desired column so the next `j` lands on it, and the anchor holding in a `deviceScaleFactor: 2` context.
- Left uncovered: §19.2 also names a DPR change and font ready for the Playwright tier. Neither is exercised end to end — both are cell-size-only reflows, covered at the node tier only.
