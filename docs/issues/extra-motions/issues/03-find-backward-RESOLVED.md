# 03: F and T find a character backward on the MdRow

**What to build:** `F` and `T` are the same find as `f`/`t` in the other direction: `F` + char lands on the previous **MdCell** with the target character in the current **MdRow**, `T` on the cell just after it. Same exact case-sensitive match, same `no "z" on line` miss with the Cursor unmoved and no wrapping to the row's end, same silent cancellation of a non-single-character argument, same count rule. The help dialog's **Find** group lists all four finds.

**Blocked by:** 02 (f and t find a character forward on the MdRow)

- [x] `F` + char lands on the previous matching cell in the current MdRow; `T` lands on the cell after it
- [x] No match earlier in the row: the Cursor stays put and the status row shows `no "z" on line`
- [x] A count repeats the step and stops at the last match reached
- [x] The help dialog's Find group lists `f`, `t`, `F` and `T`

## Comments

`F` and `T` reuse the `find` resolution and `findMdCursor` with a `FindMotion` mapped to a scan `step` and landing `offset` (`FIND_STEPS`), so `T` lands one cell after the match without wrapping past the MdRow. The homepage keymap table repeats the keymaps (§16.2), so it gained the `F` and `T` rows too, which shifted the end-of-document MdRow and wrapped ScreenRow counts in the e2e specs.
