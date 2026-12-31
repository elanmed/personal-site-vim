# 04: the runtime publishes the row window and Grid renders a snapshot

**What to build:** the runtime subscribes to the scroll position on animation frames and publishes the **Row window**, the top **ScreenRow**, the derived **ScreenCursor**, the status text and the rest of what `Grid` renders, as one snapshot. `Grid` renders that snapshot and no longer reads `scrollRef.current`, computes a **Row window** or holds a store of its own.

**Blocked by:** 01, 02, 03

- [ ] The runtime publishes `scrollTop`, `rowWindow`, `topRow`, the **ScreenCursor**, the status text and the pending key sequence in its snapshot
- [ ] One `useSyncExternalStore` call in `Grid` replaces the layout store's and the **Grid state** store's, and `Grid` creates no store of its own
- [ ] `Grid` reads no `scrollRef.current` for geometry or scroll maths and computes no **Row window** or progress fraction
- [ ] `useGridRowWindow`, `subscribeScrollTop` and their tests are gone; the row window is asserted through the runtime with fake animation frames
- [ ] `Grid` keeps the **Row views**, the status line, the progress bar, the **Notice**, the glide overlay and the `data-*` attributes
- [ ] `Grid.tsx` no longer imports a `use-grid-*` module, and the client has none left
- [ ] The Playwright specs pass unchanged, including the progress bar and readiness waits

## Comments
