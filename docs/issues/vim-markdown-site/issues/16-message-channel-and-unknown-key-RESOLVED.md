# 15: Message channel and unknown key

Blocked by: 15

## What to build

The transient message channel: a message replaces the whole status row until the next keypress, which clears it and is then processed normally; an unmatched key reports itself there.

## Acceptance criteria

- [x] any message replaces the status row's text until the next keypress, which clears it and is processed normally, never swallowed (§13.3)
- [x] an unmatched key shows `unknown key: <key>` in the status row (§13.2)
- [x] messages use the `StatusLine` group, with no separate error group (§13.4)
- [x] a Playwright spec covers a message clearing on the next keypress (§19.2)

## Comments

- The message is Grid state (`string | null`). `resolveKey`'s `unmatched` message is set on it, and the row renders `message ?? statusRowText(...)`, so a message replaces the whole row's text in the same `[data-status]` element and `StatusLine` group.
- Every keydown in normal mode clears the message before the key is resolved, so the keypress that clears it still runs.
- A bare modifier key (`Shift`, `Control`, `Alt`, `Meta`, `AltGraph`, the locks, `Fn`) and a `Meta`/`Alt` chord are not keys: `isIgnoredPress` in `src/client/keys.ts` skips them, so they neither report `unknown key` nor clear a showing message.
- Playwright coverage lives in `e2e/grid.spec.ts`: `unknown key: x` in the `StatusLine` group with the dark palette, and the next keypress clearing the message and still moving the Cursor.
