# Block on the grid font before the first layout

Type: grilling

## Question

Loading the grid font jitters the page: the shell declares the faces `font-display: swap`, and the probe span measures the _fallback_ monospace before Comic Mono arrives, so the first layout wraps at the wrong `cols`/`cellH` and rewraps on `document.fonts.ready`. Stop the jitter by blocking rendering on the font — but where does the block live, and what does the user see while it waits?

## Answer

**The block is in JS, at the mount point.** Both faces are loaded explicitly before the app renders: `main.tsx` awaits `document.fonts.load('400 20px "Comic Mono"')` and `document.fonts.load('700 20px "Comic Mono"')`, then calls `createRoot(...).render(...)`. `@font-face` alone starts no download — CSS only fetches a face once text uses it — so the gate names the faces itself.

**Why not CSS.** `font-display: block` hides text while the face loads, but it does not stop the rewrap: the probe span still measures fallback metrics, `cols` and `cellH` are computed from them, and the grid still reflows when the real face lands. The jitter is the geometry change, so the first measurement itself has to wait.

**What the user sees.** Nothing — no server-rendered content exists, so the shell paints an empty body until the first frame, which is already final. To keep that window short, the shell `<head>` preloads both faces (`<link rel="preload" as="font" type="font/ttf" crossorigin>`) so the download overlaps JS parse, and the faces stay `font-display: block` as a fallback guard if anything ever paints before the gate.

**Failure.** If either face fails to load, the gate gives up and renders with the `"Comic Mono", monospace` fallback stack — a page with the wrong font beats a page that never appears.

**Reflow triggers.** The `document.fonts.ready` re-measure from decision 07 stays (a no-op once the gate has run, and it covers a face loaded late for any other reason); the container `ResizeObserver` and the DPR-change listener are unchanged.

**Test impact.** The first layout is now final, so the "re-measures cellH once the grid font has loaded" e2e test pins a behaviour that no longer occurs; it is replaced by a check that the first painted grid already carries font metrics.

