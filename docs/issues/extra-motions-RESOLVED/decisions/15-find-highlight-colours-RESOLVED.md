# Find highlight colours

Type: grilling Blocked by: 14

## Question

What are the four ranks painted as, and do they beat a cell's own highlight group?

## Answer

Rank 1 is plain `--text`, rank 2 a warn-yellow, rank 3 an error-red, and rank 4+ the gutter's `--lineNr` grey — mirroring the plugin's `Normal` / `DiagnosticWarn` / `DiagnosticError` / `Comment`. The palette has no diagnostic hues, so two new theme variables, `--find-warn` and `--find-error`, join both themes.

A rank overrides the cell's own **Highlight group** colour outright, repainting the cell flat (normal weight and slant): a heading or link cell on the pending row reads as its rank, as the plugin's hl range paints over any line. "Which occurrence is this?" must never be hidden behind a title's colour, and the override lasts no longer than the **Find highlight** itself.

Amended by ticket 15: the override is colour only. A **markup.strong** or **markup.italic** **MdCell** keeps its own weight and slant under a pending find.

