# Spec: Content migration

The content of the previous Next.js site — `github.com/elanmed/personal-site`, its `src/posts/*.mdx` and `src/pages/resume/index.tsx` — arrives here as markdown: the blog, the blog list page and the resume.

## What migrates

- The 22 posts whose frontmatter says `isPublished: true` → `content/blog/<slug>.md`, the slug being the filename.
- `content/blog/index.md` — the **Route** `/blog`'s list page.
- `content/resume.md` — the resume.
- Dropped during grilling: `template.mdx`, and the four unpublished drafts (`security`, `switching-to-linux-desktop`, `build-your-own-fuzzy-finder`, `vscode-style-git-diffs-the-vim-way`). `isPublished`, `collection` and `slug` are not carried into the new frontmatter.

## Metadata

- `title` → frontmatter `title`; `abstract` → frontmatter `description`. Nothing else lives in frontmatter.
- `lastUpdated` becomes an italic line at the top of the body — `_December 17, 2025_` — normalised to the long date form, since one post says `Dec 17, 2025`.

## File shape

Frontmatter, then the canonical **Header** ([site-header spec](../../site-header/spec.md)), then the italic date, then the `# Title` H1 the source already opens with, then the body. Prettier is run over `content/`, collapsing the hard-wrapped paragraph lines to one line per paragraph; fenced code blocks keep their authored newlines.

## MDX → markdown

- `<Info>…</Info>` → a `>` blockquote.
- `<Image src size width height />` → a labelled link line, e.g. `[Spider-Man 2099 (1992) #1 page](/blog/spiderman-2099.webp)`. The 12 image files are copied to `public/blog/` and then converted to `.webp`, the originals deleted (ticket 04); the link lines point at the `.webp` files, a `/blog/` static route serves them from `dist/blog/`, and `linkTarget` passes a root-absolute file destination through verbatim — but only when the path names a file the build copied: an unresolved root-absolute destination is still a build failure. Images on the grid stay deferred (§20).
- `<AsciinemaPlayer src … />` → a link line to the recording. Where the casts are hosted is not settled; for now the files stay in the old repo and the link destination is left for hosting to fill in.

## Links

- Internal links are root-absolute **Routes** (`/blog/<slug>`, `/`), which resolve once the site-header spec's root-absolute destinations land (site-header ticket 01).
- The two internal links carrying a `#fragment` lose it: the grid has no anchors (§14.2).
- `mailto:` counts as a target alongside `http(s)`, so the resume's email link works.

## The blog list page

`content/blog/index.md` is the **Header** and then one `- [Title](/blog/slug)` item per post, newest first by `lastUpdated` — no dates on the lines, no `#` heading. The list ↔ directory check is site-header ticket 05.

## The resume

`content/resume.md`: the **Header**, `# Elan Medoff`, a link line `[github](…) · [linkedin](…) · [email](mailto:info@elanmed.dev)`, then:

- `## Skills` — one paragraph per tier, `**High**: Typescript, Javascript, …` (the check marks become the bold tier label).
- `## Work Experience` → `### Wealthfront` with the four roles as a bullet list (`- Senior Software Engineer, January 2024 - present — Web Platform Lead`), then each lead-in sentence followed by its bullets.
- `## Personal Projects` → a `### [use-search-param-state](…)` heading per project with its bullets.
- `## Education` → `### Johns Hopkins University` and its line.

The profile photo is dropped. The `/resume.pdf` print link stays, as a `[pdf](/resume.pdf)` bullet in the link list: the pdf is copied to `public/resume.pdf` and served like `/favicon.svg`.

## Current state

Design agreed, nothing implemented: this repo's `content/`, `src/server/links.ts`, `src/server/handler.ts` and `src/shared/utils.ts` are untouched by this spec.

Implementation tickets: [issues/](issues/) — 01 link-target plumbing, 02 the blog posts and list, 03 the resume, 04 the blog images as webp.

