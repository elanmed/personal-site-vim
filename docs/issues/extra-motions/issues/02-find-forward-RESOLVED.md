# 02: f and t find a character forward on the MdRow

**What to build:** in normal mode, `f` then a character moves the Cursor to the next **MdCell** with that character, and `t` to the cell just before it. The search covers the current **MdRow** only — across the **ScreenRows** it wrapped onto, never into another MdRow, never wrapping. The target is the pressed key's single character, matched exactly and case-sensitively, blanks and markup glyphs included. A miss leaves the Cursor where it is and shows `no "z" on line` in the status row (the character quoted, so a space target reads `no " " on line`). A press whose label is not one character (`Ctrl-D`, an arrow, `Enter`, `Esc`) cancels the pending find with the Cursor unmoved, the pending sequence cleared and no message. A count repeats the find and stops at the last match reached, so `2f` with one match ahead lands on that match. While the argument is awaited the status row shows the pending sequence. The help dialog gains a **Find** group holding `f` and `t`, each with a one-line description.

**Blocked by:** None (can start immediately)

- [x] `f` + char lands on the next matching cell in the current MdRow, including one on another ScreenRow of the same wrapped MdRow
- [x] `t` + char lands on the cell before the next match
- [x] No match: the Cursor stays put and the status row shows `no "z" on line`
- [x] A space target reads `no " " on line`
- [x] An argument that is not a single character cancels the find: Cursor unmoved, no message, pending cleared
- [x] `2f` + char lands on the second match, or on the only match ahead
- [x] A find never lands in another MdRow and never wraps to the row's start
- [x] The help dialog lists a Find group with `f` and `t`
- [x] An e2e spec drives a find against the built site

## Comments

`f` and `t` resolve to a `find` key resolution carrying the pressed character and the count; `moveMdCursor` stays for the motions that take no argument, and `findMdCursor` returns null on a miss so the reducer knows to show `no "<char>" on line`. The homepage keymap table repeats the keymaps (§16.2), so it gained the `f` and `t` rows too, which shifted the homepage's MdRow count by two. A count takes the count-th match ahead rather than stepping the till (decision 05): `2tx` with an `x` right after the Cursor lands just before the second `x`, as vim does.
