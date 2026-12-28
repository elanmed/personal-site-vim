# Spec: Homepage

`/` is the site's introduction: a short intro written as ordinary markdown, followed by the keymaps, authored inline as a markdown table. The keymaps are what the help dialog shows, so a visitor reads them on arrival and the dialog never auto-opens on `/`.

## The intro

`content/index.md` carries the intro as plain paragraphs, one per line, with no heading over the greeting:

```
hey there,
I'm Elan Medoff, a software engineer specializing in web and fullstack development.
These days, I spend most of my free time writing my own implementations of popular Neovim plugins: fuzzy finders, file trees, find-and-replace tools, and more.
I currently work at Wealthfront as a web engineer!
```

Frontmatter: `title: Elan Medoff`, `description: A software engineer specializing in web and fullstack development.`

The greeting stays plain paragraphs rather than a heading, so the page opens on the words themselves.

## The keymaps table

Below the intro, markdown mirroring what the dialog shows (§16.2): a `## Keymaps` heading, then a `## <Group>` heading per group — App, Move, Word, Line, Scroll, Links — each over a two-column `| Keys | Action |` table with the rows in `KEYMAP` order and the keys joined with `/`, as the dialog's `data-help-keys` shows them (`h/ArrowLeft`). The `[count]` row from §16.2 is the last row of the Line table, so it lands on the homepage with the rest of the keymaps; the dialog gains that row with counts (see `vim-markdown-site` ticket 26).

The table is markdown, rendered raw: §3.2 puts tables out of v1 markdown scope, so the pipes and dashes stay on the grid as plain `text` cells and the rows wrap like any other **MdRow** — the **MdCursor** walks them, the **Gutter** numbers them. It is hand-maintained beside `KEYMAP` in `src/client/keys.ts` with no build check: a binding change is the only thing that can drift it, and that is caught when it changes.

## `/` counts as the keymaps being seen

`/` never auto-opens the help dialog, and it records the keymaps as seen on load — `localStorage.helpSeen` written `true` — so a visit to `/resume` or `/blog` afterwards doesn't auto-open the dialog either. Landing directly on another route still auto-opens it once, on the same rule as §16.1. `?` opens the dialog anywhere, `/` included. Coarse pointers are unchanged (§12.4): the flag is still written, the dialog still never auto-opens.

## The demo body goes

`content/index.md`'s markdown demo body is deleted — `/long` and `/links` already cover rich markdown. The Playwright specs that pin the old homepage's text either boot `/long` instead, when they are about generic rendering, or are rewritten against the intro and raw table lines, when they are about the homepage.

## Current state

Design agreed, nothing implemented: `content/index.md`, `src/client/help.ts` and the Playwright specs are untouched by this spec.

Implementation tickets: [issues/](issues/) — 01 the homepage intro and keymap table, 02 `/` counts as the keymaps being seen.
