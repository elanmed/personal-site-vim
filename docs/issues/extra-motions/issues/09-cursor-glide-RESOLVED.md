# 09: Cursor glide

**What to build:** every key-driven motion still lands at its destination at once — `data-cursor-row`/`data-cursor-col`/`data-cursor-ch`, `data-cursorline` and `localStorage.cursor` report the destination from the first frame — and the cursor's paint glides there: one overlay cursor, in the `Cursor` group's colours and pulse, slides from the previous cell to the destination cell while the destination's own cursor paint is withheld, then hands off on landing. The tween lasts `min(120 ms, 4 ms × d)` with `d` the larger of the ScreenRow delta and the screen-column delta, eased out, so a one-cell move finishes within a frame. Any interruption — another key, a wheel or touch scroll, a reflow, a navigation — ends the glide at the destination without retargeting; the next move glides afresh. Reflow, scroll-end settlement and clicks never glide, and nothing glides under `prefers-reduced-motion: reduce`, on a coarse pointer, or with the help dialog open. The press path emits a `glide-cursor` Grid effect carrying the from/to ScreenCursors; Grid owns the overlay, Grid state gains no field, nothing is persisted.

**Blocked by:** 05 (`{` and `}` paragraph motions), 06 (`Ctrl-F` and `Ctrl-B` page motions)

- [x] a key-driven motion glides one overlay cursor from the previous cell to the destination cell, which paints its own cursor on landing
- [x] `data-cursor-*`, `data-cursorline` and `localStorage.cursor` report the destination from the first frame
- [x] duration is `min(120 ms, 4 ms × d)` with `d` the larger of the ScreenRow delta and the screen-column delta, eased out
- [x] another press, a wheel or touch scroll, a reflow or a navigation ends the glide at the destination; the next move starts a fresh glide
- [x] reflow, scroll-end settlement and clicks never glide
- [x] no glide under `prefers-reduced-motion: reduce`, on a coarse pointer or with the help dialog open
- [x] a `glide-cursor` effect is emitted for a key-driven move and for nothing else
- [x] an e2e spec drives a glide against the built site

## Comments

The press path emits a `glide-cursor` Grid effect (`src/client/grid-state.ts`) carrying the from/to ScreenCursors, and does so only when a motion or a find lands the MdCursor on a different cell; `src/client/glide.ts` owns the Glide's length (`min(120 ms, 4 ms × d)`), its pixel offset and the environment rule (`shouldGlide`). `Grid.tsx` owns the overlay — a `data-glide-overlay` span painted by the `Cursor` group's rule in `index.html`, carried from the from cell to the to cell with the Web Animations API and keyed to the effect's from/to — and withholds the destination Cell's `data-cursor` marker until it lands, while `data-cursor-*`, `data-cursorline` and `localStorage.cursor` report the destination from the first frame. A press, a click, a reflow, a cursor-mode change, a wheel, a touch move or a navigation ends the Glide at the destination; nothing glides under `prefers-reduced-motion: reduce`, on a coarse pointer or with the help dialog open. Grid state gained no field and nothing is persisted. `e2e/glide.spec.ts` drives a key-driven glide against the built site — its length and easing, the first-frame destination and each interruption — and checks that no overlay appears with the help dialog open or on a coarse pointer.

The user retimed the glide from `min(240 ms, 8 ms × d)` to `min(120 ms, 4 ms × d)`; §12.3 and this ticket carry the new length, while decision 18 keeps the original grilling record. Ticket 11's owed cross-check against this ticket's glide specs is settled: `e2e/glide.spec.ts` asserts no homepage ScreenRow counts.
