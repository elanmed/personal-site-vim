# Cursor glide

Type: grilling Blocked by: 09

## Question

Should a motion's movement of the Cursor animate, and along what rules?

## Answer

Yes, as paint only. The **MdCursor** lands at the motion's destination on the press — `data-cursor-row`/`data-cursor-col`/`data-cursor-ch`, `data-cursorline` and the persisted Cursor report the destination from the first frame — and a single overlay Cursor, in the `Cursor` group's colours, glides from the cell it left to the destination cell, the destination's own cursor paint withheld until it lands.

- **Scope**: every key-driven Motion glides, with duration scaled by distance so short hops are near-instant. Reflow, scroll-end settlement and clicks never glide; a motion landing where the Cursor already sits has nothing to glide.
- **Timing**: `min(240 ms, 8 ms × d)`, eased out, `d` the larger of the ScreenRow delta and the screen-column delta.
- **Interruption**: a glide is never retargeted — another press, a wheel or touch scroll, a reflow or a navigation ends it with the overlay at the destination, and the next key-driven move starts a fresh glide from there.
- **Environment**: no glide under `prefers-reduced-motion: reduce`, on a coarse pointer (no Cursor exists there), or with the help dialog open.
- **Model**: a `glide-cursor` Grid effect carrying the from/to ScreenCursors, emitted by the press path beside the reveal and persist effects; Grid owns the overlay and the timing, Grid state gains no field, nothing is persisted.
- **Record**: this decision, issue 09 (blocked by 05 and 06), spec §12.3 and the **Glide** term in the glossary.

**Deliberately not done.** Walking the MdCursor a ScreenRow per frame was rejected as expensive; the glide is paint only. No ADR: cheap to reverse and it reads as a plain visual easing.

