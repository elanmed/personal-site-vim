# Paragraph motion landing

Type: grilling Blocked by: 02

## Question

Where do `{` and `}` land, given a **Paragraph** is a run of non-blank **MdRows** bounded by blank ones?

## Answer

On the blank **MdRow** itself, column 0 — vim's behaviour: `}` lands on the blank row closing the current paragraph, `{` on the blank row above it (from a blank row, `}` finds the next blank row). Each clamps to the **Document**'s first/last **MdRow** at column 0.

**Deliberately not done.** No ADR: vim-exact, cheap to change.

