# 04: Author the header in content

Blocked by: 01, 02

## What to build

The **Header** block in every content file, plus the pages its links point at.

## Acceptance criteria

- [x] `content/index.md` and `content/long.md` open with the four-row **Header** block right after the frontmatter fence
- [x] `content/resume.md` exists (route `/resume`) with frontmatter and the header
- [x] `content/blog/index.md` exists (route `/blog`) with frontmatter, the header, and a list item per post
- [x] the header's `/`, `/resume` and `/blog` links resolve, so the content build passes
- [x] `npm run build:content` writes the page and markdown artifacts
