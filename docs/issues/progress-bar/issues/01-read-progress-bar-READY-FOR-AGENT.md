# 01: Read progress bar

**What to build:** a **Progress bar** in the spare strip under the status row — full container width, height the leftover `box.height − (rows + 1) × cellH` — filled with the scroll fraction `topRow / (screenRows.length − rows)` in the `--progress` yellow, `transform: scaleX` eased over ~150ms. Hidden when `screenRows.length <= rows`; no track; the transition dropped under `prefers-reduced-motion: reduce`. Spec §11.5 added with §10.1 and §15.2 amended, and the glossary extended.

**Blocked by:** None (can start immediately)

- [ ] the bar fills the whole spare strip under the status row, full container width and the entire leftover height, with nothing above it moved
- [ ] the fraction is a pure function of `topRow`, `rows` and `screenRows.length` — 0 at the top, 1 at the last screen, clamped
- [ ] no bar when the ScreenRows fit the viewport; drawn on every route and pointer type otherwise
- [ ] the fill uses `transform: scaleX` with a ~150ms ease-out transition, and no transition under `prefers-reduced-motion: reduce`
- [ ] `--progress` joins both theme blocks with the `--find-warn` yellow values and follows the theme toggle; the unfilled strip is `--text-bg`
- [ ] unit tests for the fraction and e2e coverage of the bar's width, hiding and theme
- [ ] spec §11.5 is added, §10.1 and §15.2 amended, and **Progress bar** enters the glossary
