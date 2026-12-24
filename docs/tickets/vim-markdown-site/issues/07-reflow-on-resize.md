# Reflow on resize

Type: grilling
Status: open
Blocked by: 05, 06

## Question

When the viewport width changes, what is recomputed and what is preserved?

Decide: what a resize recomputes (cols and rows, cell geometry, every line's wrap); what survives it (cursor's logical `(line, col)` and desired column; scroll position — pinned by the cursor's row, by a row fraction, or by the top logical line?); whether the cursor's row stays visible and where; debounce/throttle during a drag; whether a font/cell-size change (zoom, DPR change) invalidates measured `cellW`/`cellH`; and that the re-wrapped rows re-render before paint.
