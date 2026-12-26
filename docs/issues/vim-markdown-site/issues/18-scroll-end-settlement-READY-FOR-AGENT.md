# 17: Scroll-end settlement

Blocked by: 06

## What to build

A scroll that ends between Rows snapping to one, with the Cursor taken to the Cell under its screen position; a key pressed mid-scroll settles first, then the motion applies.

## Acceptance criteria

- [ ] on `scrollend` (with a ~120 ms idle debounce as a fallback), `topRow = round(scrollTop / cellH)`, and drift from `topRow * cellH` is written back (§11.3)
- [ ] settlement moves the Cursor to the Cell now under its screen position — same screen Row, same desired column, clamped to that Row's length — and that screen column becomes the new desired column (§11.3)
- [ ] a key pressed mid-scroll settles first, then the motion applies (§11.3)
- [ ] a Playwright spec covers scroll-end settlement in Chromium (§19.2)
