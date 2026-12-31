# 02: the layout store publishes a layout from creation

**What to build:** `createScreenLayoutStore` in `src/client/geometry.ts` publishing the empty layout from the moment it is created, and a snapshot that carries whether the grid has been measured, so the absence of a layout stops being how a caller learns there is none.

**Blocked by:** 01

- [ ] The store's snapshot is the layout plus `measured: boolean`; before the first `refresh` it is the empty layout with `measured` false
- [ ] The first `refresh` publishes the measured layout with `measured` true, and every later `refresh` keeps it true
- [ ] `flush` no longer checks for a missing layout; a pending reveal still flushes after a rewrap and still stays pending when there is nothing to reveal against
- [ ] The store's tests assert the snapshot before the first measurement, after it, and after a second one
