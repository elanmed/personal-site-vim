# 16: Cursor visibility on motion

Blocked by: 06

## What to build

Zero scroll margin: after any motion, the grid scrolls the minimum needed to keep the Cursor's Row visible, so `j` at the bottom Row scrolls by one Row.

## Acceptance criteria

- [ ] any motion scrolls the minimum needed to keep the Cursor's Row visible (§11.4)
- [ ] a Playwright spec covers the Cursor scrolling into view (§19.2)
