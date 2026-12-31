# 01: the geometry module answers for an empty layout

**What to build:** in `src/client/geometry.ts`, the empty layout as a value — no **ScreenRows**, a zero `ScreenGeometry`, zero heights — and the pure functions that take a layout or a cell height answering for it instead of for `null`. No new behaviour: a **Row window**, a top **ScreenRow** and a **Progress bar** that are empty today are empty for the same reasons afterwards.

**Blocked by:** None (can start immediately)

- [ ] `geometry.ts` exports the empty layout for a given `mdRows`: `screenRows: []`, `cellW`/`cellH`/`cols`/`rows`/`gutterCols` 0, `windowHeight` 0, `contentHeight` 0
- [ ] `rowWindowForLayout` takes a `ScreenLayout`, not a nullable one, and answers the empty **Row window** for the empty layout with no early return
- [ ] `snapScrollOffset` answers a `cellH` of 0 with `{ topScreenRow: 0, scrollTop: 0 }`
- [ ] `progressBarFraction` answers no fraction when the **ScreenRows** fit the **Viewport**, and a fraction otherwise
- [ ] `recomputeScreenLayout` takes a `previous: ScreenLayout` and, given the empty layout, reports a rewrap and a **Layout effect** exactly as the null `previous` does today
- [ ] `didGeometryChange` stops being exported and takes a `ScreenGeometry`
- [ ] `geometry.test.ts` covers the empty layout at each of those functions, replacing the cases that asserted a null `previous`
