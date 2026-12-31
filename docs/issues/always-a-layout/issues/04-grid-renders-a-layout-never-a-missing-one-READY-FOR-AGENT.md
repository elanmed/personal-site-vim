# 04: Grid renders a layout, never a missing one

**What to build:** `Grid` reading the layout's fields with no coalesces and no guards, setting its readiness marker off the snapshot's measured fact, and the hooks around it taking the layout non-null. Nothing a visitor sees changes.

**Blocked by:** 01, 02, 03

- [ ] `Grid` reads `layout.geometry` and `layout.screenRows` directly: both heights, `data-visible-rows`, `data-cols`, `data-top-row`, the status line's width and the status padding all come from fields, with no `layout === null`, `geometry === null`, `?? NO_SCREEN_ROWS` or `?? 0` left over the layout
- [ ] `data-app-ready` is set when the snapshot's `measured` turns true, in the layout effect that sets it today
- [ ] `topRow` is one `snapScrollOffset` call, and the **Progress bar** renders off `progressBarFraction`'s answer
- [ ] `RowViews` renders unconditionally; the **Glide** overlay's guard keeps only the **Glide** and the **ScreenCursor**'s cell
- [ ] `useGridRowWindow` takes a `ScreenLayout`, and the effect-apply hook's guard on a missing geometry goes
- [ ] The Playwright specs pass unchanged
