# 26: Counts before motions

Blocked by: 12

## What to build

A **Count** prefix on motions (decision 22): digits accumulate in the keymap's pending buffer, `resolveKey` returns `{ kind: "motion", motion, count }`, `moveMdCursor` repeats a single-step motion count times, and `{count}gg`/`{count}G` address an **MdRow**. The status row shows the pending sequence, and the help dialog gains a `[count]` row.

## Acceptance criteria

- [ ] digits accumulate before a motion; a count is at least 1 and `0` alone stays the line-start motion (`0gg` = `0` then `gg`) (§12.2, decision 22)
- [ ] every countable motion repeats its single-step move count times, inheriting clamping and desired-column handling (§12.2)
- [ ] `{count}gg` and `{count}G` go to **MdRow** `count` (Gutter number, 1-based) on its first non-blank cell, desired column = landed screen column; overshoot clamps to the last row (§12.2)
- [ ] `g` stays a prefix: a count then `g` waits for the second `g` (§12.2)
- [ ] `0`, `^`, `$` drop a count; a count before any non-countable binding is dropped and the binding runs; `3x` is `unknown key: x` (§13.2)
- [ ] the status row shows the pending sequence right-aligned (`3`, then `3g`), cleared when the motion fires or the sequence is dropped, with the other fields unmoved (§13.1)
- [ ] the help dialog carries the `[count]` row from the keymap table (§16.2)
- [ ] `node --test` covers the keys and cursor modules; Playwright covers typed counts and the status row (§19.2)
