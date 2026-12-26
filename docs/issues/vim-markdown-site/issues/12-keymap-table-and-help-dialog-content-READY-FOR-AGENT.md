# 11: Keymap table and help dialog content

Blocked by: 06

## What to build

The keymap table that is the single source of truth for bindings (`keys`, `action`, `description`) and that the key handler dispatches on, plus the native modal `<dialog>` rendering those bindings as two text columns, grouped, styled from the root palette variables and opened by `?`.

## Acceptance criteria

- [ ] the keymap table is the single source of truth for bindings (keys, action, description) and the key handler dispatches from it (§16.2)
- [ ] the dialog renders from that table, grouped move/word/line/scroll/links/app, one line of description per binding (§16.2)
- [ ] it is a native `<dialog>` opened with `showModal()`, two text columns (keys, description), styled from the root palette CSS variables (§16.3)
- [ ] `?` opens it at any time (§16.1)
