# Counts before motions

Type: grilling Blocked by: 05

## Question

Decision 05 ruled counts out of v1: digits were not a count prefix and `5j`, `3w`, `5G` were unmatched keys. What is a **Count** now — which motions take one, what it means, how the key state machine reads it, where a pending count is shown, and does the help dialog teach it?

## Answer

A **Count** is a number typed before a motion: digits accumulate in the keymap's pending buffer, and any count is at least 1 — `0` only continues a count after a non-zero digit, so `0` stays the line-start motion (`0gg` reads as `0` then `gg`).

**Scope.** Generic. Every countable motion repeats its existing single-step move count times inside `moveMdCursor` (`3j` = three screen rows, `3w` = three words, `2Ctrl-D` = two half pages), inheriting the existing clamping and desired-column handling. `0`, `^` and `$` are absolute targets where repetition means nothing, so they drop the count.

**Addressing.** `{count}gg` and `{count}G` read the count as an address: **MdRow** `count` — the number the Gutter shows for it, 1-based — landing on that row's first non-blank **MdCell** (the `gg`/`G`/`^` rule) with the desired column set to the landed screen column. A count past the Document's last row clamps to it. `g` stays a pure prefix: a count then `g` enters pending and the jump happens on the second `g`, so `{count}g` alone never jumps.

**Stray counts.** A count in front of a binding that cannot use one is dropped and the binding runs (`3?`, `3gf`, `3t`); `3x` is `unknown key: x`.

**Where it lives.** `resolveKey` returns `{ kind: "motion", motion, count }`. A counted `gg`/`G` resolves to a new `line-address` motion (target **MdRow** `count - 1`); bare `gg`/`G` stay `document-start`/`document-end`. `MoveOptions` gains `count`.

**Status row.** The row gains a right-aligned pending-sequence field showing the typed keys as they arrive (`3`, then `3g`), cleared when the motion fires or the sequence is dropped. `route`, `line:col` and `NORMAL` never shift; the whole row stays `StatusLine`.

**Help dialog.** One extra row in the keymap-derived table — keys `[count]`, description "repeat a motion; `[count]gg` and `[count]G` go to line `[count]`". Per-binding descriptions are unchanged.

**Deliberately not done.** No ADR: counts are cheap to take back out, and this ticket is the record of the reversal.

