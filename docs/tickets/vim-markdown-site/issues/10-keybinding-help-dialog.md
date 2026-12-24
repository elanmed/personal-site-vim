# 10: Keybinding help dialog

Status: ready-for-agent
Blocked by: 06

## What to build

The help dialog: a native modal `<dialog>` whose contents are rendered from the same keymap table the key handler dispatches on, opening automatically on the first visit and reopened with `?`.

## Acceptance criteria

- [ ] the keymap table is the single source of truth for bindings (keys, action, description) and the dialog renders from it, grouped move/word/line/scroll/links/app (§16.2)
- [ ] opens automatically on the first visit; the `localStorage` flag is written on first close, so a reload mid-read shows it again and it never auto-opens twice (§16.1)
- [ ] `?` reopens it; it is modal with the grid, scroll, scroll-end snapping and `<Space>t` inert while open (§16.1, §16.4)
- [ ] closes on `q`, `Esc`, `?` and a backdrop click; every other key is ignored; focus returns to the grid and pending state clears (§16.5)
- [ ] a Playwright spec covers first-visit auto-open, modal inertness and each close key (§19.2)
