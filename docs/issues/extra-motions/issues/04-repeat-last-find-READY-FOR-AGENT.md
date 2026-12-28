# 04: `;` and `,` repeat the last find

**What to build:** every find sets the **Last find** — the character, the direction and whether it stops on the target or just short of it. `;` repeats it exactly; `,` repeats it with the direction reversed, so `fo` then `,` behaves as `Fo` and `to` then `,` as `To`. Before any find, `;` or `,` shows `no previous find` and leaves the Cursor put. The memory belongs to the grid's interaction state and is not persisted: a reload or a navigation to another route forgets it. Both keys take counts like the finds they repeat (`3;` is the third next match).

**Blocked by:** 02 (f and t find a character forward on the MdRow), 03 (F and T find a character backward on the MdRow)

- [ ] `;` repeats the last find in the same direction, keeping find-or-till
- [ ] `,` repeats it in the opposite direction (`fo` then `,` behaves as `Fo`; `to` then `,` as `To`)
- [ ] `;`/`,` before any find show `no previous find` and leave the Cursor put
- [ ] A reload or a route change clears the Last find
- [ ] `3;` lands on the third next match, clamping at the last match reached
- [ ] The help dialog's Find group lists `;` and `,`
