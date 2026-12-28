# 07: `ge` previous word end

**What to build:** `ge` moves the Cursor to the last **MdCell** of the previous **Word** — the `e` rule run backwards over the existing **Word** classes (keyword, punctuation, blank), so from anywhere inside a Word it lands on the end of the Word before it. Blank **MdRows** are crossed without stopping, and the motion clamps at the Document start like the other word motions. Counts repeat the step.

**Blocked by:** None (can start immediately)

- [x] `ge` from mid-word lands on the last cell of the previous Word
- [x] `ge` from a Word's first cell lands on the previous Word's last cell
- [x] Blank MdRows are crossed without stopping
- [x] Clamping at the Document start matches `b`
- [x] `2ge` moves two Words back
- [x] The help dialog lists `ge` in the Word group

## Comments

`ge` is the `word-end-back` motion: counted like the other word motions, it scans backwards over the shared blank-skipping `scanBack` helper, landing on the last `MdCell` of the previous non-blank `Word` and clamping through `clampToDocumentStart` like `b`. The `ge` binding sits in the Word keymap group after `e`, and the homepage keymap table repeats it, shifting the homepage's later `MdRow`s and wrapped `ScreenRow` counts in the e2e specs.
