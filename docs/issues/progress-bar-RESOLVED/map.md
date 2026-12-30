# Progress bar

## Destination

A yellow **Progress bar** — a 3px hairline in the grid's top padding, full width — showing how far the **Viewport** has scrolled through the **Document**, easing smoothly between rows; the site spec amended and the glossary extended to match.

**The spec:** [spec.md](../vim-markdown-site/spec.md) — amended by the decision below (new §11.5, §10.1 and §15.2 amended).

## Notes

- Consult the `grilling` and `domain-modeling` skills, as the site itself was charted; every question here was settled in one grilling session.
- The bar sits in the container's existing top padding (`GRID_PADDING`), laid over it rather than in the flow, so nothing above it moves.

## Decisions so far

- [Read progress bar](decisions/01-read-progress-bar-RESOLVED.md): scroll fraction of ScreenRows, a 3px hairline in the container's top padding (the whole spare strip was too tall on review), hidden when the Document fits the viewport, eased with a ~150ms transition, `--progress` yellow, no track.

