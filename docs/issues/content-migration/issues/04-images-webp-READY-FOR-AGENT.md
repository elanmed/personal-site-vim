# 04: The blog images as webp

Blocked by: 02

## What to build

The 11 blog images ticket 02 copied into `public/blog/` become `.webp`, their jpgs are deleted, and the link lines in `content/blog/*.md` point at the new files (see [../spec.md](../spec.md)).

One-off: no converter is added to `package.json` and no script is committed. Install `sharp` with `npm i --no-save sharp` and drive it from a throwaway node script.

## Acceptance criteria

- [ ] every `public/blog/*.jpg` is converted to `<same basename>.webp` and the `.jpg` deleted, leaving 11 webp files and no jpg
- [ ] sharp settings: `quality: 80`, metadata stripped, dimensions identical to the source; the script aborts if any webp is not smaller than its jpg
- [ ] every image link line in `content/blog/*.md` ends `.webp`, and no `.jpg` destination remains in `content/`
- [ ] `package.json`, `package-lock.json` and `scripts/` are untouched by the conversion
- [ ] `content/` passes `npm run prettier-check`; `npm run build` succeeds, so every `/blog/*.webp` link resolves to a copied file
