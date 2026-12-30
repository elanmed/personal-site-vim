# 01: Restore the Viewport at the MdCursor on reload

**What to build:** A reload restores the MdCursor from `localStorage` and the Viewport opens with the MdCursor's ScreenRow revealed — the same anchor a Reflow does — instead of at the top of the Document.

**Blocked by:** None (can start immediately)

- [ ] Reloading a Document whose stored MdCursor sits below the fold opens with that ScreenRow in view
- [ ] A Document that fits the Viewport, or a MdCursor on the first ScreenRow, still opens at the top
- [ ] `pointer: coarse` devices unchanged (no stored cursor, no viewport anchor)
- [ ] e2e: store a deep cursor, reload, assert the cursor's ScreenRow is inside the Viewport — red before the fix
- [ ] `npm run build`, `npm run lint`, `npm run types` and `node --test` pass
