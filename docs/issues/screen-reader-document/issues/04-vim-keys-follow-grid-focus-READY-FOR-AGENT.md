# 04: Vim keys follow grid focus

**What to build:** Vim keys act on the grid only while the grid has focus. The keydown listener attaches to the grid container instead of `window`, so a screen-reader user tabbing to a **Screen-reader document** link stops driving the hidden **MdCursor** — `j`, `d` and `gf` do nothing — while a sighted visit is unchanged, because the container takes focus on mount and nothing else in the page is focusable.

**Blocked by:** None (can start immediately)

- [ ] Every existing keybinding suite still passes unchanged
- [ ] A browser test: after Tab moves focus to a link in the `main`, pressing `j` leaves the cursor where it was, and `gf` does not navigate
- [ ] With focus back in the grid, keys behave as before
