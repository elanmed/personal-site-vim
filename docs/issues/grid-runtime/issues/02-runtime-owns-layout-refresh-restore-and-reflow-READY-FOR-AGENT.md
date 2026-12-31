# 02: the runtime owns layout refresh, restore and reflow, in that order

**What to build:** the runtime attaches the layout refresh (ResizeObserver, device-pixel-ratio watch, font-ready refresh, first measure), restores the **MdCursor**'s **ScreenRow** and the **Viewport**'s top **ScreenRow**, and flushes the layout store's pending reveal on reflow — in that order, inside one module. `use-grid-layout-refresh.ts`, `use-grid-scroll-restore.ts` and `use-grid-reflow.ts` are deleted with their test files.

**Blocked by:** 01; [visitor 02](../../visitor/issues/02-the-visitor-owns-the-coarse-pointer-policy-READY-FOR-AGENT.md)

- [ ] The runtime measures on attach and refreshes on a container resize, a device-pixel-ratio change and the fonts becoming ready
- [ ] A first layout anchors the **MdCursor** — its **Desired column** and the reveal of its **ScreenRow** — as the today's first layout does
- [ ] The restored scroll lands before the first **Reflow**, and a runtime test asserts the order by asserting the state and effects each produces
- [ ] A reflow that changes the wrap, the cell size or the viewport rows reveals the **MdCursor**'s new **ScreenRow**; a recompute that changes nothing does not
- [ ] A reveal with nothing to reveal against yet stays pending until the next layout, as today
- [ ] `use-grid-layout-refresh.ts`, `use-grid-scroll-restore.ts`, `use-grid-reflow.ts` and their test files are deleted
- [ ] The Playwright specs pass unchanged

## Comments
