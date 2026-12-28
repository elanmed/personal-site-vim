# 03: F and T find a character backward on the MdRow

**What to build:** `F` and `T` are the same find as `f`/`t` in the other direction: `F` + char lands on the previous **MdCell** with the target character in the current **MdRow**, `T` on the cell just after it. Same exact case-sensitive match, same `no "z" on line` miss with the Cursor unmoved and no wrapping to the row's end, same silent cancellation of a non-single-character argument, same count rule. The help dialog's **Find** group lists all four finds.

**Blocked by:** 02 (f and t find a character forward on the MdRow)

- [ ] `F` + char lands on the previous matching cell in the current MdRow; `T` lands on the cell after it
- [ ] No match earlier in the row: the Cursor stays put and the status row shows `no "z" on line`
- [ ] A count repeats the step and stops at the last match reached
- [ ] The help dialog's Find group lists `f`, `t`, `F` and `T`
