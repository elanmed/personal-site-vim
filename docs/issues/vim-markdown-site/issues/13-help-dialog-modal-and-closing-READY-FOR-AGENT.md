# 12: Help dialog modal and closing

Blocked by: 12

## What to build

The dialog's modal behaviour: while open the grid is inert, it closes on `q`, `Esc`, `?` and a backdrop click, and every other key is ignored; on close focus returns to the grid and pending state is cleared.

## Acceptance criteria

- [ ] while open the grid is inert: no motions, no scroll, no scroll-end snapping, no `t`; only the close keys are read (§16.4)
- [ ] closes on `q`, `Esc`, `?` (toggle) and a click on the backdrop (§16.5)
- [ ] every other key is ignored, so a stray keypress cannot dismiss it (§16.5)
- [ ] on close focus returns to the grid and pending state is cleared (§16.5)
- [ ] a Playwright spec covers modal inertness and each close key (§19.2)
