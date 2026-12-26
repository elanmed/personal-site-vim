# 22: Cursor-anchored reflow

Blocked by: 11, 17

## What to build

After a reflow the Cursor keeps its logical position and the view settles back onto it, covered end to end in a real browser.

## Acceptance criteria

- [ ] the Cursor keeps its logical `(line, col)`, takes its new screen column as the desired column, and scrolls minimally back into view after the virtualizer count updates (§10.5)
- [ ] a Playwright spec covers a viewport resize and a `deviceScaleFactor` context (§19.2)
