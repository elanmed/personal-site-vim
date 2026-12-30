# Find scans the MdRow

Type: grilling Blocked by: 02

## Question

What does a **Find** search: the current **MdRow**, the current **ScreenRow** slice, or forward through the whole **Document**?

## Answer

The current **MdRow** — vim's line scope, with the **MdRow** as the logical line the glossary defines it to be. A wrapped paragraph is therefore one searchable line: the match may sit on another **ScreenRow**. A **Find** never crosses into another MdRow and never wraps to the other end of the row.

**Deliberately not done.** No ADR: this is vim's own rule, and the glossary's word for the logical line makes it the only reading that fits.

