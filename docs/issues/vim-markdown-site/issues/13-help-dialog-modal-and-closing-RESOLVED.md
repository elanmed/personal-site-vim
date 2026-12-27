# 13: Help dialog modal and closing

Blocked by: 12

## What to build

The dialog's modal behaviour: while open the grid is inert, it closes on `Esc`, `?` and a backdrop click, and every other key is ignored; on close focus returns to the grid and pending state is cleared.

## Acceptance criteria

- [x] while open the grid is inert: no motions, no scroll, no scroll-end snapping, no `t`; only the close keys are read (§16.4)
- [x] closes on `Esc`, `?` (toggle) and a click on the backdrop (§16.5)
- [x] every other key is ignored, so a stray keypress cannot dismiss it (§16.5)
- [x] on close focus returns to the grid and pending state is cleared (§16.5)
- [x] a Playwright spec covers modal inertness and each close key (§19.2)

## Comments

- While the dialog is open the key handler resolves only help actions from the keymap (`resolveHelpKey`: `Esc`, `?`) and ignores everything else, including repeat of `?`; the layout-settle effect is skipped so pending scrolls wait until close.
- `q` is not a close key and stays unbound: the close-help entry is `Esc` only (§16.2, §16.5), and `q` is ignored while the dialog is open like any other stray key.
- Backdrop clicks close via a point-in-rect check on the dialog's click event; a click inside the dialog is ignored. Focus returns to the grid container (`data-grid`, `tabIndex={-1}`) on close, and the pending key sequence is cleared.
- Playwright coverage in `e2e/help.spec.ts`: each close key, grid inertness (motions, theme toggle, wheel scroll), a viewport resize while open deferring the cursor scroll until close, ignored stray keys, backdrop click vs inside click, focus return and pending clearing; `resolveHelpKey` is node-tested in `src/client/keys.test.ts`.
