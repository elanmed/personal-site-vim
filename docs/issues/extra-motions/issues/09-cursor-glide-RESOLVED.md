# 09: Cursor glide

**What to build:** every key-driven motion still lands at its destination at once — `data-cursor-row`/`data-cursor-col`/`data-cursor-ch`, `data-cursorline` and `localStorage.cursor` report the destination from the first frame — and the cursor's paint glides there: one overlay cursor, in the `Cursor` group's colours and pulse, slides from the previous cell to the destination cell while the destination's own cursor paint is withheld, then hands off on landing. The tween lasts `min(240 ms, 8 ms × d)` with `d` the larger of the ScreenRow delta and the screen-column delta, eased out, so a one-cell move finishes within a frame. Any interruption — another key, a wheel or touch scroll, a reflow, a navigation — ends the glide at the destination without retargeting; the next move glides afresh. Reflow, scroll-end settlement and clicks never glide, and nothing glides under `prefers-reduced-motion: reduce`, on a coarse pointer, or with the help dialog open. The press path emits a `glide-cursor` Grid effect carrying the from/to ScreenCursors; Grid owns the overlay, Grid state gains no field, nothing is persisted.

**Blocked by:** 05 (`{` and `}` paragraph motions), 06 (`Ctrl-F` and `Ctrl-B` page motions)

- [ ] a key-driven motion glides one overlay cursor from the previous cell to the destination cell, which paints its own cursor on landing
- [ ] `data-cursor-*`, `data-cursorline` and `localStorage.cursor` report the destination from the first frame
- [ ] duration is `min(240 ms, 8 ms × d)` with `d` the larger of the ScreenRow delta and the screen-column delta, eased out
- [ ] another press, a wheel or touch scroll, a reflow or a navigation ends the glide at the destination; the next move starts a fresh glide
- [ ] reflow, scroll-end settlement and clicks never glide
- [ ] no glide under `prefers-reduced-motion: reduce`, on a coarse pointer or with the help dialog open
- [ ] a `glide-cursor` effect is emitted for a key-driven move and for nothing else
- [ ] an e2e spec drives a glide against the built site
