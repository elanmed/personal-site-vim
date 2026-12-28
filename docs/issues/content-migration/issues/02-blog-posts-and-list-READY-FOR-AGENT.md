# 02: The blog posts and the blog list page

Blocked by: 01, site-header 01

## What to build

The 22 published posts from the old site land as `content/blog/<slug>.md`, and `content/blog/index.md` becomes the `/blog` list page (see [../spec.md](../spec.md)).

## Acceptance criteria

- [ ] 22 files at `content/blog/<slug>.md`, slug = source filename, no other posts
- [ ] frontmatter is `title` and `description` (from the source's `title` and `abstract`), nothing else
- [ ] each file is: frontmatter, the canonical **Header**, the italic date (`_December 17, 2025_`, long form throughout), the `# Title` H1, then the body
- [ ] every `<Info>` is a `>` blockquote; every `<Image>` is a labelled link line pointing at `/blog/<file>`; every `<AsciinemaPlayer>` is a link line to its recording
- [ ] the 11 image files are copied into `public/blog/`
- [ ] the two internal links with a `#fragment` point at their post's route without the fragment
- [ ] `content/blog/index.md` is the **Header** plus `- [Title](/blog/slug)` per post, newest first by `lastUpdated`, no dates, no heading
- [ ] `content/` passes `npm run prettier-check`, with paragraphs on one line each
- [ ] `npm run build`, `npm run lint`, `npm run types`, `npm run test:e2e` pass
