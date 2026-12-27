# 21: Link click

Blocked by: 19, 21

## What to build

A click on a Cell where `gf` resolves following the link, through the same resolution rule and the same navigation handler as `gf`.

## Acceptance criteria

- [x] a click on a link Cell follows the link with the same resolution rule and handler as `gf` (§17)
- [x] a Playwright spec clicks a link Cell (§19.2)

## Comments

- The click handler resolves the clicked Cell to an MdCursor with `toMdCursor` and moves the Cursor there — the clicked screen column becomes the desired column — then, unless the click landed on a filler Cell, reads the target with `linkAt` and hands it to the same `followLink(target, LINK_BROWSER)` `gf` uses. A filler Cell skips the link check and clamps to the Row's last Char.
- An external link's new tab leaves the original tab's Cursor on the clicked Cell; spec §14.3 and §17 are amended accordingly (they previously said the Cursor was left untouched), and §13.2's `no link under cursor` no longer names a click, which moves the Cursor instead.
- Playwright coverage in `e2e/grid.spec.ts`: an internal link Cell navigates the same tab, an external one opens a new tab without an opener and leaves the Cursor on the clicked Cell with its desired column surviving a `k`/`j` round trip. The ticket-21 placeholder test ("leaves the Cursor put until ticket 22 follows it") is replaced by those two.
