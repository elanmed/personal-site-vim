# 03: The resume

Blocked by: 01

## What to build

`content/resume.md` — the resume from the old site's `/resume` page, as markdown (see [../spec.md](../spec.md)).

## Acceptance criteria

- [ ] the file is: frontmatter, the canonical **Header**, `# Elan Medoff`, the link line `[github](…) · [linkedin](…) · [email](mailto:info@elanmed.dev)`, then the four sections
- [ ] `## Skills` carries one `**High**: …`, `**Medium**: …`, `**Low**: …` paragraph, the check-mark tiers becoming the bold labels, and every skill the old page listed
- [ ] `## Work Experience` → `### Wealthfront` with the four roles as bullets (title, timeframe, and `— Web Platform Lead` on the first), then each lead-in sentence followed by its bullets
- [ ] `## Personal Projects` → one `### [name](href)` heading per project with its bullets; `## Education` → `### Johns Hopkins University` with its line
- [ ] the profile photo and the `/resume.pdf` print link are not carried over
- [ ] `content/` passes `npm run prettier-check`; `npm run build` succeeds, so the `mailto:` link and the header links all resolve
