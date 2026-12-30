# Read progress bar

Type: grilling

## Question

A yellow bar at the bottom of the screen shows how much the reader has scrolled, and animates smoothly. What does it measure, what box does it occupy, when is it not drawn, how does it move, what colour is it, and where does the record land?

## Answer

**What it measures.** The scroll fraction of the current **Document**: `topRow / (screenRows.length − rows)`, clamped to 0–1 — 0 at the top, full at the last screen. Not the **MdCursor**'s position and not a high-water mark: it answers "how much is left below me", follows wheel and touch scrolling as well as keys, and stores nothing.

**Box.** The spare strip under the **status Row**: full container width, height the whole leftover `box.height − (rows + 1) × cellH` — under one cell tall, never quite 0 because the container's 8px padding is part of the slack. No minimum thickness; nothing above it moves.

**When it is not drawn.** When the Document's **ScreenRows** fit the viewport (`screenRows.length <= rows`) there is no scroll range and no bar. Otherwise it shows on every route and every pointer type — it does not depend on the keyboard.

**Motion.** Derived from `topRow`, which the scroll listener snaps to a **ScreenRow**, so the value steps row by row; the bar is painted with `transform: scaleX(progress)` (`transform-origin: left`) and a ~150ms ease-out transition the browser interpolates. Under `prefers-reduced-motion: reduce` the transition is dropped, as the cursor glide is.

**Colour.** A new `--progress` palette slot in both theme blocks holding the `--find-warn` yellow (`#f0c674` dark, `#eab700` light), so the bar doesn't move when find colours change. No track: the unfilled strip stays `--text-bg`.

**Record.** A new effort, `docs/issues/progress-bar/`; the spec gains `§11.5 Progress bar`, §10.1 notes the spare strip is the bar's height and §15.2 gains the `--progress` slot; the glossary gains **Progress bar** (avoid: reading position, scroll indicator).

## Comments

On review the reader found a bar the height of the whole spare strip too tall and distracting, so it became a 3px hairline, in the same `--progress` yellow, laid in the container's top padding above the scroll box so the grid's first Row does not move; its box is no longer the spare strip under the status Row. Spec §10.1, §11.5 and the glossary follow.

