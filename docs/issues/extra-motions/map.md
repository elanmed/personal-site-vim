# Extra motions

## Destination

The grid's normal-mode keymap gains the character-find family (`f`/`t`/`F`/`T` plus `;`/`,`) and the three cheap neighbours that reuse definitions the model already has (`{`/`}`, `Ctrl-F`/`Ctrl-B`, `ge`), with the site spec amended and the glossary extended to match.

**The spec:** [spec.md](../vim-markdown-site/spec.md) — amended by the decisions below.

## Notes

- Consult the `grilling` and `domain-modeling` skills, as the site itself was charted; every question here was settled in one grilling session.
- **Settled while charting**: search (`/pattern`, `n`/`N`, `*`/`#`, a match highlight group) stays fog — see the site map's fog list; operators, visual mode, registers and text objects remain out.
- The decisions came first; implementation is sliced in `issues/`, numbered in dependency order.

## Decisions so far

- [Theme toggle on gt](decisions/01-theme-toggle-on-gt-RESOLVED.md): the toggle moves from `t` to `gt` — joining `gg`/`gf` under the `g` prefix — freeing `t` for till-char; a stray count drops (`3gt` toggles).
- [Motions to add](decisions/02-motions-to-add-RESOLVED.md): `f`/`t`/`F`/`T` + `;`/`,`, `{`/`}`, `Ctrl-F`/`Ctrl-B`, `ge`; `%`, `(`/`)`, `W`/`B`/`E`, `H`/`M`/`L`, `+`/`-`, `|`, `zt`/`zz`/`zb` parked.
- [Find scans the MdRow](decisions/03-find-scans-the-mdrow-RESOLVED.md): a **Find** searches only the current **MdRow** — across the **ScreenRows** it wrapped onto, never into another MdRow, never wrapping — vim's line-scoped rule.
- [Target character](decisions/04-target-character-RESOLVED.md): any **MdCell** whose `ch` equals the pressed key's single character, case-sensitive, blanks and markup glyphs included; a press whose label is not one character cancels the pending find silently.
- [Find counts](decisions/05-find-counts-RESOLVED.md): a count repeats the single step and stops at the last match reached — no vim-style cancellation; `;`/`,` count the same way.
- [Find misses](decisions/06-find-misses-RESOLVED.md): the cursor stays and the status row shows `no "z" on line`, quoted so a space target reads; never wraps.
- [Repeat keys](decisions/07-repeat-keys-RESOLVED.md): `;` repeats the last **Find** as-is, `,` reverses its direction; the **Last find** lives in **Grid state**, gone on reload or navigation.
- [Keymap groups](decisions/08-keymap-groups-RESOLVED.md): one new **Find** group; `{`/`}` in Move, `ge` in Word, `Ctrl-F`/`Ctrl-B` in Scroll, `gt` in App.
- [Where the record lands](decisions/09-where-the-record-lands-RESOLVED.md): this wayfinding effort, the spec amended where it states the keymap (§12.2, §12.4, §13.2, §15.3, §16), and the glossary extended.
- [Paragraph motion landing](decisions/10-paragraph-motion-landing-RESOLVED.md): `}` lands on the blank **MdRow** closing the current **Paragraph** at column 0, `{` on the blank one above; clamped at the Document ends.
- [Full page distance](decisions/11-full-page-distance-RESOLVED.md): `Ctrl-F`/`Ctrl-B` move `rows` **ScreenRows** by the `Ctrl-D` rule — no two-line overlap.
- [No ADR](decisions/12-no-adr-RESOLVED.md): every decision is cheap to reverse and reads as plain vim, so the tickets are the whole record.
- [Find highlight scope](decisions/13-find-highlight-scope-RESOLVED.md): a pending find colours the whole **MdRow** beyond the cursor, across the **ScreenRows** it wrapped onto, in the search direction.
- [Find highlight ranks](decisions/14-find-highlight-ranks-RESOLVED.md): every **MdCell** beyond the cursor is ranked — blanks and markup glyphs included — by how many times its `ch` has occurred outward from the cursor; `F`/`T` mirror the count leftwards.
- [Find highlight colours](decisions/15-find-highlight-colours-RESOLVED.md): rank 1 plain, 2 bold warn, 3 bold error, 4+ dimmed, via new `--find-warn` / `--find-error` theme vars; a rank overrides the cell's highlight group.
- [Find highlight lifecycle](decisions/16-find-highlight-lifecycle-RESOLVED.md): derived from the pending sequence, shown while a find awaits its character and gone the instant it resolves — no stored state, no lingering.
- [Where the highlight record lands](decisions/17-where-the-highlight-record-lands-RESOLVED.md): decisions 13–16 here, a new ticket `08`, and a **Find highlight** term in the glossary.
- [Cursor glide](decisions/18-cursor-glide-RESOLVED.md): every key-driven motion glides paint only — one overlay cursor start to destination, the destination already the Cursor, `min(240 ms, 8 ms × d)` eased out, never retargeted, skipped under reduced motion, via a `glide-cursor` Grid effect.

## Not yet specified

- **Parked motions** — `%`, `(`/`)`, `W`/`B`/`E`, `H`/`M`/`L`, `+`/`-`/`Enter`, `|`, `zt`/`zz`/`zb`: each is cheap, none is needed now.
- **Search** — `/pattern`, `n`/`N`, `*`/`#`, a match highlight group: still fog (site map).
