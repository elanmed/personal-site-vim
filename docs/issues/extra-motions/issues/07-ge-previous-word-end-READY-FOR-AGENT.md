# 07: `ge` previous word end

**What to build:** `ge` moves the Cursor to the last **MdCell** of the previous **Word** — the `e` rule run backwards over the existing **Word** classes (keyword, punctuation, blank), so from anywhere inside a Word it lands on the end of the Word before it. Blank **MdRows** are crossed without stopping, and the motion clamps at the Document start like the other word motions. Counts repeat the step.

**Blocked by:** None (can start immediately)

- [ ] `ge` from mid-word lands on the last cell of the previous Word
- [ ] `ge` from a Word's first cell lands on the previous Word's last cell
- [ ] Blank MdRows are crossed without stopping
- [ ] Clamping at the Document start matches `b`
- [ ] `2ge` moves two Words back
- [ ] The help dialog lists `ge` in the Word group
