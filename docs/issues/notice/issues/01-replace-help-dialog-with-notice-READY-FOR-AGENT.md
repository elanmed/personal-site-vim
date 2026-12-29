# 01: Replace the help dialog with the notice

**What to build:** the help dialog's one sentence becomes a **Notice** — a toast of one `<p>`, the sentence verbatim, pinned bottom-center of the viewport and styled from the palette CSS variables. It shows on a first visit to a non-homepage route with a fine pointer, goes on any key, any click or ~8s, and writes `localStorage.noticeSeen` on dismissal; the grid stays live while it shows. `helpOpen`, its key/scroll gating, the `?`/`q` help bindings and their `toggle-help`/`close-help` actions are removed; the stored flag is renamed `noticeSeen`; spec §16 and §12.4 and the glossary are amended to match.

**Blocked by:** None (can start immediately)

- [ ] the dialog in `src/client/Grid.tsx` is a toast of one `<p>` holding the sentence verbatim, no heading, list, close button or `<dialog>`/`showModal()`
- [ ] the toast shows on a first visit to a non-homepage route with a fine pointer and goes on any key, any click, or ~8s, whichever comes first
- [ ] dismissal writes `localStorage.noticeSeen`; the `helpSeen` key and its helpers are renamed
- [ ] the grid stays live while the toast shows: no motion, scroll or scroll-end gating, and `helpOpen` leaves Grid state
- [ ] `?` (`toggle-help`) and `q` (`close-help`) leave the keymap table and the action union
- [ ] the toast is styled from the palette CSS variables and follows the theme toggle
- [ ] unit tests and `e2e/help.spec.ts` are rewritten for the notice
- [ ] spec §16 is rewritten with §16.4 removed, §12.4 drops `?`, and the glossary gains **Notice** and drops the help-dialog clauses
