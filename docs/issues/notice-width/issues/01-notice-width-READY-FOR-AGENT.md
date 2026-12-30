# 01: Notice keeps its width as the viewport shrinks

**What to build:** The **Notice** holds one width — its single-line natural width — as the viewport narrows, and only shrinks once the viewport leaves less than the side gutter (16px, the current `calc(100vw - 32px)`) on each side. Today it wraps at half the viewport, because `left: 50%` makes the shrink-to-fit available width 50vw; it should be bounded by the whole viewport minus the gutter instead, staying centered. Spec §16.3 amended.

**Blocked by:** None (can start immediately)

- [ ] the Notice's box width is unchanged as the viewport shrinks from wide down to the gutter threshold, and it stays bottom-centered
- [ ] below the threshold the Notice shrinks with the viewport, keeping the 16px gutter on each side (max width `100vw - 32px`)
- [ ] the sentence wraps inside the Notice rather than overflowing it
- [ ] e2e: the Notice's width is equal at two wide viewports and shrinks to viewport width minus 32px at a narrow one
- [ ] spec §16.3 is amended to state the width rule
- [ ] `npm run build`, `npm run lint`, `npm run types` and `node --test` pass
