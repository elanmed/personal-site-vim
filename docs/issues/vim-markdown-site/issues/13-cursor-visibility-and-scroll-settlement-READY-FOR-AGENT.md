# 13: Cursor visibility and scroll-end settlement

Blocked by: 06, 12

## What to build

The Cursor stays on screen while moving, and a scroll that ends between Rows snaps to one, taking the Cursor to the Cell under its screen position.

- [ ] any motion scrolls the minimum needed to keep the Cursor's Row visible (§11.4)
- [ ] scroll-end snaps to `topRow = round(scrollTop / cellH)` and moves the Cursor to the cell under its screen position; a key mid-scroll settles first (§11.3)
- [ ] Playwright covers scroll-end settlement in Chromium (§19.2)
