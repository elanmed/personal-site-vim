# Row addresses and counts

Type: grilling Blocked by: 25

## Question

What do `+`, `-`, `Enter` and `g_` land on, and which take a count?

## Answer

`+` and `Enter` move one **MdRow** down, `-` one up, landing on the row's first non-blank cell by `^`'s rule (all-blank → its last cell, empty → column 0); they are countable, clamp at the Document ends, and reset the **desired column**.

`g_` lands on the last non-blank cell of the current MdRow, falling back to the row's last cell when it is blank throughout; an absolute target, so it drops a count and resets the desired column.

**`|` is dropped** — it stays parked with `%` and `Ctrl-E`/`Ctrl-Y`, since a screen-column address adds nothing the row ends do not cover.

**Record**: the `+`/`-`/`Enter` and `g_` bullets in spec §12.2.

