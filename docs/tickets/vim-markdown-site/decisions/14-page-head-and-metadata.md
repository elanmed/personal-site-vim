# Page head and document metadata

Type: grilling
Status: resolved

## Question

What does the HTML head of a page carry, and where does it come from?

The page shell is Vite's `index.html`, so decide what it carries and what is filled per route. Decide: `<title>` (file name? first heading? frontmatter?), `<meta name="description">`, `lang`, the viewport meta for a full-screen grid (and what mobile gets), favicon, whether a `<noscript>` fallback exists, and whether frontmatter is supported in v1 at all or explicitly out.

## Answer

**Frontmatter.** Every `content/**/*.md` starts with `---` on line 1, a YAML block, and a closing `---` line. The block is parsed with the `yaml` package and stripped through the closing line before the markdown parse. Required keys: `title` and `description` (non-empty strings); unknown keys are ignored; missing, empty, wrong-typed, or malformed YAML fails the build naming the file. No content-derived or route-path fallbacks.

**Artifact placement.** `title` and `description` are top-level fields in the page artifact beside `lines` — `dist/pages/about.json` is `{ "title", "description", "lines" }`; the server embeds the whole artifact as `#page-data` and uses the metadata to fill the head. (Amends ticket 12's bare-Document shape.)

**Head.** The server fills per route: `<title>` from `title`, `<meta name="description">` from `description`; `<html lang="en">` is fixed; `<meta name="viewport" content="width=device-width, initial-scale=1">`; a static `public/favicon.svg` linked from the shell; and a JS-disabled fallback: a `<noscript>` in the head carries `<meta http-equiv="refresh" content="0; url=/markdown/<path>.md">` redirecting to the route's raw markdown (mirroring `content/`, per ticket 13), with a body `<noscript>` link to the same URL as a no-refresh fallback; no JavaScript-required message.
