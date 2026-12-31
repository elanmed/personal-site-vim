# 03: Serve the screen-reader document beside the grid

**What to build:** A screen-reader user now gets the whole page as a **Screen-reader document** and never the grid. Each page's **Screen-reader document** is rendered during the content build into its own **Page artifact** beside the page JSON and the markdown copy, mirroring the source path, written and read by the module that owns the **Route** ↔ artifact mapping — so a construct the renderer cannot handle fails the content build. The shell emits it as a visually-hidden `<main>` at the body marker, ahead of the grid's mount point, with a class rule that keeps it out of sight but in the accessibility tree; the grid container is `aria-hidden="true"`, which also silences the **Gutter**, the **Glide** overlay and the **Notice**. The not-found page has no `<main>` and no artifact.

**Blocked by:** 02 (render the screen-reader document)

- [ ] The content build writes the third artifact for every page, under the mirrored path, and fails when the renderer throws
- [ ] The artifact read returns it and the duplicate-route rule is unchanged
- [ ] Every page's HTML has one `<main>` with the visually-hidden class, before the grid's mount point, containing headings and anchors; the not-found shell has none
- [ ] The `<main>` is not visible and the grid container is `aria-hidden="true"`
- [ ] A browser test: the `main` landmark resolves with readable text and a real link, and no grid text is exposed to assistive technology
