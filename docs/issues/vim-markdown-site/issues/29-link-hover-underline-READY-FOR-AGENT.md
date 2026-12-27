# 29: Link hover underline

Blocked by: none

## What to build

A **Link run** underlines and shows `cursor: pointer` when the pointer is over it or the **MdCursor** sits in it, gated behind `@media (hover: hover) and (pointer: fine)` (§17, §12.3).

## Acceptance criteria

- [ ] a pure function groups a ScreenRow's Cells into its Link runs — contiguous Cells sharing one `link` target — with node-tier tests (§17)
- [ ] the client holds the active targets: the hovered run union the Cursor's run; `mouseover`/`mouseout` on the scroll container reads the run off the event target (§17)
- [ ] each ScreenRow marks its run segments with a marker attribute; the underline and `cursor: pointer` are pure CSS off it, so no Row re-renders while the pointer moves within one run (§17)
- [ ] the whole run underlines, across every ScreenRow it wrapped onto, and the underline is a decoration, not a Highlight group — no palette variable (§17)
- [ ] a coarse pointer never underlines, and a tap leaves nothing underlined; a `hasTouch: true` context sees neither underline nor pointer change (§17, §12.4)
- [ ] Playwright specs assert computed `text-decoration-line` and `cursor` for both signals, and their absence on a non-link Cell — no screenshots (§19.2, §19.4)
