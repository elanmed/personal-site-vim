# 15: Cursor-anchored reflow

Blocked by: 08, 13

## What to build

After a reflow the Cursor keeps its logical position and the view settles back onto it, covered end to end in a real browser.

- [ ] the Cursor keeps its logical `(line, col)`, takes its new screen column as the desired column, and scrolls minimally back into view after the virtualizer count updates (§10.5)
- [ ] Playwright covers a viewport resize and a `deviceScaleFactor` context (§19.2)
