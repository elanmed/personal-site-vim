# 09: Geometry recompute rules

Blocked by: 06

## What to build

What a geometry change recomputes: `cols` and `rows` come from the container's own box, the wrap and row indices are rebuilt only when `cols` changed, a `rows`-only change resizes the window, and a cell-size-only change updates the CSS cell size and pixel heights without re-wrapping.

## Acceptance criteria

- [ ] `cols`/`rows` derive from the container box, never the viewport (§10.1)
- [ ] the wrap of every Line, `totalRows` and all row indices recompute only when `cols` changed (§10.3)
- [ ] a `rows`-only change resizes the window and re-applies the visibility rule (§10.3)
- [ ] a cell-size-only change with `cols` unchanged updates the CSS cell size and the pixel heights (`rows * cellH`, `totalRows * cellH`) without re-wrapping (§10.3)
- [ ] node tests cover the recompute rules (§19.2)
