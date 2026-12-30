# A notice, not a help dialog

Type: grilling

## Question

The help dialog is to keep only the "This site is ..." sentence — no heading, no keymap list. What is the thing that shows it, when does it show and go, what happens to the help keys, and where does the record land?

## Answer

**Form.** A **Notice**: a toast pinned bottom-center of the viewport, styled from the root palette CSS variables (so it follows `gt`), one `<p>` holding the sentence verbatim — "This site is navigated with vim normal-mode keybindings - or a mouse if you prefer!" — no heading, no keymap list, no close button, no hint. No `<dialog>`, no `showModal()`, no backdrop: with one line left, a modal shell buys focus trapping and inertness for content that needs neither.

**Lifecycle.** The auto-show rule is unchanged: on a first visit to a non-homepage route with a fine pointer. It goes on any key, any click, or after ~8s — whichever comes first — and `localStorage` records it seen on dismissal, so a reload mid-show shows it again and it never appears twice. While it shows the grid stays live: no motions suppressed, no scroll gating, no scroll-end snapping gated.

**Storage.** The flag is renamed `helpSeen` → `noticeSeen`. The site is not live, so there is no migration and no returning reader to show it to twice.

**Keys.** `?` (`toggle-help`) and `q` (`close-help`) leave the keymap: the keymap list was what `?` showed, and the homepage markdown is where the keymaps are readable now. Pressing `?` and getting one sentence back would read as a broken cheatsheet.

**Vocabulary.** **Notice** enters the glossary (avoid: toast, hint, banner, tooltip); **Keymaps** loses its "what the help dialog shows" clause; **Grid state** loses "help open" — a notice that blocks nothing is not interaction state.

**Record.** This effort, the spec's §16 rewritten (§16.4 modal deleted) and §12.4's `?` removed, ticket `01` for the implementation; decision 18 of the site effort stays untouched as the record of the dialog.

