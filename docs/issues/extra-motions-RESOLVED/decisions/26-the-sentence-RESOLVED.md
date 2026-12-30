# The Sentence

Type: grilling Blocked by: 25

## Question

What ends a **Sentence** in our **MdCell** stream, and where do `(` and `)` land?

## Answer

A **Sentence** ends at a terminator cell (`.`/`!`/`?`) followed, after any run of closing cells (`)` `]` `"` `'`), by a blank cell or the end of the **MdRow**; a blank MdRow bounds one too. So a `.` in `https://x.y` never ends a sentence — no markup, link or code-fence awareness is needed.

`)` lands on the first non-blank cell of the next sentence, crossing MdRows; `(` on the first non-blank of the current sentence unless already there, else of the one before. Both clamp at the Document ends, reset the **desired column**, and repeat with a count.

**Record**: the **Sentence** term in `GLOSSARY.md` and the `(`/`)` bullet in spec §12.2.

