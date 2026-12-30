# Scope of this batch

Type: grilling Blocked by: 02

## Question

Which parked motions does this second batch pick up?

## Answer

Six bindings in two groups:

- **`W` / `B` / `E`** — the WORD motions, a second word class beside **Word**;
- **`H` / `M` / `L`** — the viewport's top, middle and bottom rows.

**`gE` joins them**: vim's WORD family has `gE` (the last char of the previous WORD, the `ge` twin), so it rides along with `W`/`B`/`E`.

**Still parked** — `%`, `(`/`)`, `+`/`-`/`Enter`, `|`, `zt`/`zz`/`zb`. **Search** stays fog (site map).

**Deliberately not done.** No ADR: an additive list, reversible by deleting entries.

