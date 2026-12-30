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
- [Find highlight colours](decisions/15-find-highlight-colours-RESOLVED.md): rank 1 plain, 2 warn, 3 error, 4+ dimmed, via new `--find-warn` / `--find-error` theme vars; a rank overrides the cell's highlight group colour only — ticket 15 leaves the cell's own weight and slant alone.
- [Find highlight lifecycle](decisions/16-find-highlight-lifecycle-RESOLVED.md): derived from the pending sequence, shown while a find awaits its character and gone the instant it resolves — no stored state, no lingering.
- [Where the highlight record lands](decisions/17-where-the-highlight-record-lands-RESOLVED.md): decisions 13–16 here, a new ticket `08`, and a **Find highlight** term in the glossary.
- [Cursor glide](decisions/18-cursor-glide-RESOLVED.md): every key-driven motion glides paint only — one overlay cursor start to destination, the destination already the Cursor, `min(240 ms, 8 ms × d)` eased out, never retargeted, skipped under reduced motion, via a `glide-cursor` Grid effect.
- [Scope of this batch](decisions/19-scope-of-this-batch-RESOLVED.md): `W`/`B`/`E`/`gE` and `H`/`M`/`L`; the rest stays parked.
- [The WORD unit](decisions/20-word-unit-RESOLVED.md): a **WORD** is a maximal run of non-blank **MdCells** — markup and punctuation included — and `W`/`B`/`E`/`gE` reuse `w`/`b`/`e`/`ge`'s stepping over it.
- [Viewport motion landing](decisions/21-viewport-motion-landing-RESOLVED.md): `H`/`L` on the viewport's first/last ScreenRow clamped to the Document, `M` on `top + floor(rows / 2)`, each on the row's first non-blank cell, desired column reset.
- [Counts](decisions/22-counts-RESOLVED.md): `W`/`B`/`E`/`gE` countable, repeating the single step; `H`/`M`/`L` uncountable, count dropped.
- [Keymap groups](decisions/23-keymap-groups-RESOLVED.md): `W`/`B`/`E`/`gE` in Word after `ge`, `H`/`M`/`L` in Move after `{`/`}`.
- [Where this batch's record lands](decisions/24-where-the-record-lands-RESOLVED.md): decisions 19–24 here, tickets `10` and `11`, spec §12.2 and §16.2 amended, **WORD** in the glossary, no ADR.
- [Scope of the expansion](decisions/25-scope-of-the-expansion-RESOLVED.md): `(`/`)`, `+`/`-`/`Enter`, `g_`, the scroll family and the alias keys; `%`, `|`, `Ctrl-E`/`Ctrl-Y` stay parked, the stateful group stays out.
- [The Sentence](decisions/26-the-sentence-RESOLVED.md): a terminator followed by closing cells then a blank or the row's end, with a blank MdRow a boundary too; `)` to the next sentence's first non-blank, `(` to the current one's unless already there.
- [Row addresses](decisions/27-row-addresses-RESOLVED.md): `+`/`-`/`Enter` one MdRow with `^`'s landing, countable; `g_` the row's last non-blank, dropping a count; `|` dropped.
- [Alias keys](decisions/28-alias-keys-RESOLVED.md): `gj`/`gk` bind as listed aliases of `j`/`k` and `g0`/`g$` of `0`/`$`, rather than flipping `0`/`$` to logical-line ends.
- [The `z` family and page aliases](decisions/29-the-z-family-RESOLVED.md): `zt`/`zz`/`zb` scroll the Cursor's ScreenRow to top/centre/bottom, `z<CR>`/`z.`/`z-` also land on the row's first non-blank; `Space`/`Backspace` alias `Ctrl-F`/`Ctrl-B`; none takes a count.
- [Keymap groups for the expansion](decisions/30-keymap-groups-for-the-expansion-RESOLVED.md): `(`/`)` and `+`/`-`/`Enter` in Move, `g_`/`g0`/`g$` in Line, the `z` family and `Space`/`Backspace` in Scroll.
- [Where this expansion's record lands](decisions/31-where-the-expansions-record-lands-RESOLVED.md): decisions 25–31 here, tickets `12`–`14`, spec §12.2 and §16.2 amended, **Sentence** in the glossary, no ADR.

## Not yet specified

- **Parked motions** — `%`, `|`, `Ctrl-E`/`Ctrl-Y`: each is cheap, none is needed now.
- **Stateful motions** — marks, the jump list and `g;`/`g,`: they need stored state the model has none of.
- **Search** — `/pattern`, `n`/`N`, `*`/`#`, a match highlight group: still fog (site map).

