# Personal site (vim-style terminal)

A markdown-backed personal site that renders each document as a grid of character cells and is navigated with vim normal-mode keys.

## Language

**Document**: A parsed markdown source file as the site renders it: an ordered list of **MdRows**.

**MdRow**: A logical line of a **Document** — a paragraph folds to one, a code block keeps its authored newlines. _Avoid_: Line, screen line

**MdCell**: The unit of an **MdRow**: one character with exactly one **highlight group** and, when it is part of one, a link target. _Avoid_: Char, glyph

**Link run**: Every **MdCell** of one link's source span — `[`, label, `]`, `(`, URL, `)` — sharing one resolved target: the cells where `gf` resolves and a click follows. It can straddle **ScreenRows** when the **MdRow** wraps. _Avoid_: link span, anchor

**Highlight group**: The named semantic role painted onto a **ScreenCell** (`text`, `markup.heading.1`, `markup.link.url`, …), keyed by the theme. _Avoid_: Style, class, token

**Fence language**: The first word of a fenced code block's info string, mapped to the tree-sitter grammar that highlights its content (`ts`→typescript, `sh`→bash). Absent, unrecognised or unsupported, the fence paints `markup.raw`. _Avoid_: code language, syntax, block type

**Paint pass**: One layer of a **Document**'s painting: the captures — a **Highlight group**, a span, a rank — the highlighter lays down in order, block then inline then code. A pass returns its captures in **Document** offsets; the paint rule (largest span first, the lower rank wins a tie) belongs to the highlighter, not to the pass. _Avoid_: highlight layer, stage, phase

**ScreenRow**: One band of the laid-out **Document**: up to `cols` **ScreenCells**, produced by slicing an **MdRow**; an **MdRow** becomes one or more **ScreenRows**. It depends on `cols` alone — scroll and viewport height leave it alone. _Avoid_: Display line, md row

**ScreenCell**: One **MdCell** occupying one column of a **ScreenRow**, or the filler that pads the **ScreenRow** out to `cols`. _Avoid_: Column, slot

**Header**: The site navigation a **Document** opens with: a link to the homepage, then a blog link, separated by `·`, closed by a `---` divider. It is authored markdown like the rest of the **Document** — reached by the **MdCursor**, numbered by the **Gutter**, wrapped like any **MdRow** — not a band of chrome. _Avoid_: nav bar, navbar, menu

**Gutter**: The column of line numbers beside the **ScreenRow** grid: an **MdRow**'s 1-based position on its first **ScreenRow**, blank beside its continuation **ScreenRows**. It is not made of **ScreenCells**; the **ScreenCursor** never enters it. _Avoid_: line number column, number column

**Viewport**: The visible window onto the **ScreenRows**: a `topScreenRow` and a height in rows.

**Row window**: The contiguous range of **ScreenRows** the grid paints: the **Viewport** rows plus an overscan above and below, clamped to the **Document**. Derived from the row count, cell height, scroll position and **Viewport** height. _Avoid_: virtual items, visible items

**ScreenCursor**: A **ScreenRow** index and a cell in it — where the **MdCursor** sits in the laid-out **Document**. Derived, never stored.

**MdCursor**: The position in a **Document** that keys act on: an **MdRow** (`mdRow`), an **MdCell** in it (`mdCol`), and a **desired column**. _Avoid_: Pointer, caret

**Desired column**: The screen column a vertical move aims for, kept unclamped while a short **ScreenRow** clamps the **MdCursor**. A horizontal move, a jump, a reflow and the first layout's anchor each set it to the landed screen column. _Avoid_: curswant, virtual column

**Word**: A maximal run of **MdCells** of one class: a **keyword** (any Unicode letter or digit, or `_`), **punctuation** (any other non-blank character), or blank. `w`, `b`, `e` and `ge` step across **Words**. _Avoid_: token, chunk

**WORD**: A maximal run of non-blank **MdCells** within an **MdRow**: every non-blank cell belongs to exactly one **WORD**, whatever its class, and blanks alone separate them. `W`, `B`, `E` and `gE` step across **WORDs**. _Avoid_: big word, vim WORD

**Paragraph**: A run of non-blank **MdRows** bounded by blank ones. `{` and `}` step across **Paragraphs**, landing on the blank **MdRow** that bounds them. _Avoid_: block, section

**Sentence**: A run of **MdCells** ended by a terminator (`.`/`!`/`?`) followed, after any closing cells, by a blank cell or the end of the **MdRow**; a blank MdRow bounds one too. `(` and `)` step across **Sentences**. _Avoid_: clause, phrase

**Find**: A character search within one **MdRow**, landing on the **MdCell** whose `ch` is the target: `f`/`t` search forward and `F`/`T` back, `t`/`T` stopping just short of the target. `;` repeats the last **Find**, `,` repeats it backwards. _Avoid_: search, jump

**Find highlight**: The colouring a pending **Find** lays over the rest of its **MdRow**: every **MdCell** beyond the **MdCursor**, outward in the search direction, ranked by how many times its `ch` has occurred so far — first, second, third, then dimmed. Gone the moment the target key resolves the find. _Avoid_: match highlight, find shading

**Last find**: The character, direction and find-or-till of the most recent **Find** — what `;` and `,` replay. `f`, `t`, `F` and `T` each set it. Lives in **Grid state**, so a reload or a navigation forgets it. _Avoid_: last search, previous match

**Count**: A number typed before a **Motion** in normal mode, either an address (**MdRow**'s 1-based Gutter number for `gg`/`G`) or a repetition of the motion. _Avoid_: Number, digit, prefix

**Keymaps**: The site's normal-mode bindings as a reader sees them: each entry a keys label, the action it performs and a one-line description, grouped App, Move, Word, Line, Scroll, Links, Find — the homepage repeats them as markdown. _Avoid_: help text, cheatsheet, keybindings

**Grid state**: The grid's interaction state — **MdCursor**, pending key sequence, **Last find**, message, pointer down — with the actions that change it and the reducer that returns the next state from an action and the current **ScreenRows**. A listener beside the reducer turns `(action, previous, next)` into a list of **Grid effects**; the store's `dispatch` reduces, notifies and runs the listener. The state owns no layout and touches no DOM. _Avoid_: slice, session, app state

**Grid effect**: One thing a **Grid state** action asks of the grid beyond the next state — scroll the **ScreenCursor** into view, persist the **MdCursor**, persist the **Viewport**'s top **ScreenRow**, toggle the theme, follow a link, **Glide** the Cursor's paint — returned as data by the listener beside the reducer.

**Glide**: The animated carry of the **ScreenCursor**'s paint from the cell it held to the cell a key-driven **Motion** landed on, while the **MdCursor** is already at the destination. _Avoid_: animation, tween, transition

**Grid runtime**: The module that owns the grid's browser seam: the DOM handles, the listeners, the layout effects and the store dispatch that wire **Grid state** and the screen layout to the page. Its interface is attach, detach and the snapshot the grid renders from. _Avoid_: grid controller, grid manager, grid service

**Progress bar**: The 3px yellow hairline in the grid's top padding, showing how far the **Viewport** has scrolled through the **Document**: the fraction `topRow / (screenRows.length − rows)` clamped to 0–1 — 0 at the top, 1 at the last screen, eased with `transform: scaleX` over ~150 ms, absent when the **ScreenRows** fit the **Viewport**. No track; it stores nothing. _Avoid_: reading position, scroll indicator

**Layout effect**: One thing a layout change asks of the row window once the re-wrapped **ScreenRows** have rendered: anchor the **MdCursor** — its **desired column** and the reveal of its **ScreenRow** — whenever the **ScreenRows** were wrapped or the geometry changed, the first layout included, so a load reveals the restored **MdCursor**'s **ScreenRow** when the **Viewport** does not already show it (§12.1). The layout store holds it pending until Grid flushes it from a layout effect, and a reveal with nothing to reveal against yet stays pending. _Avoid_: layout callback

**Reflow**: A geometry recompute after the first layout that changes something — the wrap, the cell size or the viewport rows: the **MdCursor** keeps its logical position, its **desired column** becomes its new screen column, and its new **ScreenRow** is revealed. A recompute that changes nothing is not a reflow. The first layout anchors the **MdCursor** the same way, though it is not a reflow. _Avoid_: resize, re-layout

**Route**: The URL path a page serves at, derived from its source path with no extension: `index` → `/`, `blog/index` → `/blog`, `blog/post` → `/blog/post`; no trailing slash. One source file has one **Route**, though the **Not-found document** also serves every unknown URL.

**Not-found document**: The **Document** the site answers a URL matching no **Route** with: `content/404.md`, whose own **Route** is `/404` and which every unknown URL also serves, under HTTP 404. It is an ordinary **Document** — **Header**, title, description, **Screen-reader document** — filled into the shell and negotiated like any page; only the status code says the URL missed. _Avoid_: 404 page, error page

**Notice**: The one-line first-visit message pinned bottom-center of the viewport: a paragraph saying the site is keyboard-navigable, gone on any key, any click or after ~8s, with `localStorage.noticeSeen` written on dismissal. It only shows on a non-homepage **Route** and a fine pointer, and the grid stays live while it shows. _Avoid_: toast, hint, banner, tooltip

**Visitor**: The client's model of the person in front of it: whether they are key-driven (a fine pointer) and the four things the site remembers about them — the **MdCursor**, the **Viewport**'s top **ScreenRow** per **Route**, the theme, and the **Notice**'s dismissal. One module owns the storage keys, their shapes and the coarse-pointer policy. _Avoid_: session, profile, preferences, user

**Page artifact**: One **Document** as the build emits it: the page JSON (`title`, `description`, `lines`) under `dist/pages/`, the raw markdown copy under `dist/markdown/` and its **Screen-reader document** under `dist/screen-reader/`, all mirroring the source path. One module owns the **Route** ↔ artifact mapping, the duplicate-route rule, and reading and writing all three files. _Avoid_: page data, manifest

**Collection**: A run of sibling posts in the blog list page, introduced by a label list item naming them, its posts nested beneath as an indented sub-list — `thousand-comics` and `interesting-vim`, per the previous site's `collection` frontmatter. Membership lives only in `content/blog/index.md`: the group takes the slot of its newest member, and the members follow the collection's own order, its `order`-0 post first. _Avoid_: series, category, tag

**Screen-reader document**: The **Document** as assistive technology receives it: its markdown rendered as semantic HTML — headings, lists, code blocks and real links — while the grid is hidden from assistive technology and the **Screen-reader document** is hidden from sight. Its links follow a **Link run**'s target, new-tab included. _Avoid_: a11y page, accessible version, text alternative, plain markdown
