# 04: `;` and `,` repeat the last find

**What to build:** every find sets the **Last find** — the character, the direction and whether it stops on the target or just short of it. `;` repeats it exactly; `,` repeats it with the direction reversed, so `fo` then `,` behaves as `Fo` and `to` then `,` as `To`. Before any find, `;` or `,` shows `no previous find` and leaves the Cursor put. The memory belongs to the grid's interaction state and is not persisted: a reload or a navigation to another route forgets it. Both keys take counts like the finds they repeat (`3;` is the third next match).

**Blocked by:** 02 (f and t find a character forward on the MdRow), 03 (F and T find a character backward on the MdRow)

- [x] `;` repeats the last find in the same direction, keeping find-or-till
- [x] `,` repeats it in the opposite direction (`fo` then `,` behaves as `Fo`; `to` then `,` as `To`)
- [x] `;`/`,` before any find show `no previous find` and leave the Cursor put
- [x] A reload or a route change clears the Last find
- [x] `3;` lands on the third next match, clamping at the last match reached
- [x] The help dialog's Find group lists `;` and `,`

## Comments

`;` and `,` resolve to a `repeat-find` key resolution (reversed for `,`) carrying the count, and the **Last find** is a `lastFind` field on **Grid state** — the character plus the `FindMotion` — so it dies with the page; navigation is a full page load, so a route change forgets it too. `findMdCursor` takes `repeat`, which makes a till repeat skip the match beside the **MdCursor** (a repeat moves past the match it landed short of, as vim does), while its count still steps the single find per decision 05. A find that misses sets the **Last find** too, as vim's does. The homepage keymap table repeats the keymaps (§16.2), so it gained the `;` and `,` rows as well, which shifted the homepage's MdRow, wrapped ScreenRow and status-row counts in the e2e specs.
