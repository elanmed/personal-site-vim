# Notice

## Destination

The help dialog becomes a **Notice** — a one-line, first-visit toast saying the site is keyboard-navigated — with the keymap list, its keys and its modal inertness gone, the site spec amended and the glossary extended to match.

**The spec:** [spec.md](../vim-markdown-site/spec.md) — amended by the decision below (§16 rewritten, §12.4 amended).

## Notes

- Consult the `grilling` and `domain-modeling` skills, as the site itself was charted; every question here was settled in one grilling session.
- The site is not live, so the stored flag is renamed outright — no migration.

## Decisions so far

- [A notice, not a help dialog](decisions/01-notice-instead-of-help-dialog-RESOLVED.md): the dialog becomes a one-line toast pinned bottom-center, dismissed by any key, any click or ~8s, the grid live throughout; `?`/`q` leave the keymap, `helpSeen` becomes `noticeSeen`, **Notice** enters the glossary.

