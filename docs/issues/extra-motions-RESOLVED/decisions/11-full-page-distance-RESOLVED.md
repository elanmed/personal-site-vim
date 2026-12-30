# Full page distance

Type: grilling Blocked by: 02

## Question

How far do `Ctrl-F` and `Ctrl-B` move?

## Answer

`rows` **ScreenRows** — one screen — by the same vertical rule as `j`/`k` (desired column honoured), clamped at the Document ends, then the scroll offset adjusted minimally to keep the cursor's row visible. The exact `Ctrl-D` rule with a different distance: no vim two-line overlap, no magic number to teach.

