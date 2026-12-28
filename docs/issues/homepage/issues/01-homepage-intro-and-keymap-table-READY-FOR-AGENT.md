# 01: The homepage intro and keymap table

Blocked by: none

## What to build

`content/index.md` becomes the site's introduction: the intro paragraphs followed by the keymaps as a raw markdown table (see [../spec.md](../spec.md)), replacing the markdown demo body the page carries today.

## Acceptance criteria

- [ ] `content/index.md` frontmatter is `title: Elan Medoff`, `description: A software engineer specializing in web and fullstack development.`
- [ ] the intro is four plain paragraphs, one per source line, in the spec's wording, with no heading over the greeting
- [ ] below it, `## Keymaps`, then a `## <Group>` heading per group — App, Move, Word, Line, Scroll, Links — each over a `| Keys | Action |` table whose rows follow `KEYMAP` order with the keys joined by `/` (`h/ArrowLeft`)
- [ ] the `[count]` row from §16.2 is the last row of the Line table
- [ ] the tables render raw — pipes and dashes as plain `text` **MdCells**, wrapping and cursor-navigable like any **MdRow**
- [ ] the old demo body of `content/index.md` is deleted
- [ ] Playwright specs that pin the old homepage's text either boot `/long` instead or are rewritten against the intro and raw table lines
- [ ] a Playwright spec covers the homepage: the intro paragraphs render at their **MdRows** and the keymap table rows appear with their source characters
- [ ] `node --test`, `npm run lint`, `npm run types`, `npm run test:e2e` pass
