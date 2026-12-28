# 12: `(` and `)` sentence motions

**What to build:** a **Sentence** ends at a terminator cell (`.`/`!`/`?`) followed, after any run of closing cells (`)` `]` `"` `'`), by a blank cell or the end of the **MdRow**; a blank MdRow bounds one too, so a `.` in `https://x.y` never ends a sentence. `)` lands the **MdCursor** on the first non-blank cell of the next sentence, crossing MdRows; `(` on the first non-blank of the current sentence unless already there, else of the one before. Both clamp at the Document ends, reset the **desired column**, repeat with a count, and sit in the Move group of the help dialog and the homepage keymap table.

**Blocked by:** None (can start immediately)

- [ ] `)` lands on the first non-blank cell of the next Sentence, crossing MdRows
- [ ] `(` lands on the first non-blank cell of the current Sentence, or of the previous one when already there
- [ ] a terminator followed by closing cells then a blank or the end of the row ends a Sentence, and a blank MdRow bounds one
- [ ] a `.` inside a run like `https://x.y` does not end a Sentence
- [ ] a count repeats the step, both clamp at the Document ends and reset the desired column
- [ ] the Move group in the help dialog and the homepage keymap table list `(` and `)`
