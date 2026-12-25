# 02: Parse content into page artifacts

Status: ready-for-agent
Blocked by: none

## What to build

The content build turning authored markdown into page artifacts: frontmatter validation, source normalisation, the two-pass tree-sitter parse into a Document whose chars are all `text` to start with, the route table walked from `content/`, and the `dist/pages` / `dist/markdown` output. No highlighting and no browser yet — verifiable from the artifacts and node tests.

## Acceptance criteria

- [ ] every content file needs frontmatter `title` and `description`; missing, empty, wrong-typed or malformed YAML fails the build naming the file (§3.1)
- [ ] CRLF normalises, tabs expand at 4-column stops, a blank line is an empty Line, whitespace-only lines and trailing spaces keep their spaces (§3.4)
- [ ] parse is two-pass: block grammar, then inline over each inline node's range minus its named children, with uncaptured chars defaulting to `text` (§4.1–4.2, §4.5)
- [ ] route table: `content/index.md` → `/`, nested `index.md` → its directory, no trailing slashes; build fails on duplicate routes, uppercase segments and non-`.md` files (§6.1–6.3)
- [ ] `dist/pages/**/*.json` holds `{ title, description, lines }` with each Char `{ ch, group, link? }`, and `dist/markdown/**/*.md` holds the raw copies (§5.1–5.2, §7.2)
- [ ] `npm run build` runs the Vite build first, then the content build (§7.1)

## Notes

- 03 pins the artifact shape (`dist/pages/**.json`, `dist/markdown/**.md`) with placeholder Lines; this ticket fills `lines` from the real parse and adds the multi-route half — nested `index.md`, frontmatter failures, route validation, unresolved links.
