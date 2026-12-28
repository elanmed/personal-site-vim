# 26: Counts before motions

Blocked by: 12

## What to build

A **Count** prefix on motions (decision 22): digits accumulate in the keymap's pending buffer, `resolveKey` returns `{ kind: "motion", motion, count }`, `moveMdCursor` repeats a single-step motion count times, and `{count}gg`/`{count}G` address an **MdRow**. The status row shows the pending sequence, and the help dialog gains a `[count]` row.

## Acceptance criteria

- [x] digits accumulate before a motion; a count is at least 1 and `0` alone stays the line-start motion (`0gg` = `0` then `gg`) (§12.2, decision 22)
- [x] every countable motion repeats its single-step move count times, inheriting clamping and desired-column handling (§12.2)
- [x] `{count}gg` and `{count}G` go to **MdRow** `count` (Gutter number, 1-based) on its first non-blank cell, desired column = landed screen column; overshoot clamps to the last row (§12.2)
- [x] `g` stays a prefix: a count then `g` waits for the second `g` (§12.2)
- [x] `0`, `^`, `$` drop a count; a count before any non-countable binding is dropped and the binding runs; `3x` is `unknown key: x` (§13.2)
- [x] the status row shows the pending sequence right-aligned (`3`, then `3g`), cleared when the motion fires or the sequence is dropped, with the other fields unmoved (§13.1)
- [x] the help dialog carries the `[count]` row from the keymap table (§16.2)
- [x] `node --test` covers the keys and cursor modules; Playwright covers typed counts and the status row (§19.2)

## Comments

- `resolveKey` reads the pending buffer as an optional digit prefix plus an optional partial binding, matches it against `KEYMAP` (multi-key bindings included, so `g` waits for `gg`/`gf`), and returns `{ kind: "motion", motion, count }`; counted `gg`/`G` resolve to a `line-address` motion whose `count` is the 1-based MdRow address, while `0`/`^`/`$` and stray counts drop to count 1.
- `moveMdCursor` takes `count`, asserts it is at least 1, repeats each counted motion step until it saturates (a fixpoint break, so a huge count cannot spin), and lands `line-address` on the addressed MdRow's first non-blank cell with the desired column set to the landed screen column. `COUNTED_MOTIONS` in `src/client/cursor.ts` is the single list of repeatable motions, shared with `keys.ts`.
- The status row renders the pending sequence in a right-aligned `[data-status-pending]` span via flexbox, leaving the route, logical position and mode in place; the help dialog gains the `[count]` row as the last Line entry in `KEYMAP` (a null-action, help-only row), matching §16.2.
- `Grid`'s keydown handler reads `store.getState()` instead of a render snapshot, so a key pressed just after a state change (closing the help dialog) is never handled against stale state.
- Tests: `keys.test.ts` covers digit accumulation, counted motions, address motions, absolute targets, stray counts and the help table; `cursor.test.ts` covers repetition, clamping, desired-column handling and `line-address`; Playwright covers typed counts (`3l`, `2w`, `3j`, `2Ctrl-D`, `3gg`, `5G`, `99G`, `3$`, `0`/`0gg`), the right-aligned pending sequence and the help dialog's `[count]` row.
