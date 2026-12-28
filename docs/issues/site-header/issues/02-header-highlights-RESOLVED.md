# 02: Header highlights

Blocked by: none

## What to build

Two captures so the header's bold brand link and `---` divider paint instead of falling to `text`/`markup.link.label`.

## Acceptance criteria

- [x] the block query paints `(thematic_break) @punctuation.special`
- [x] the inline query paints a `link_text` inside `strong_emphasis` as `markup.strong`, placed after the link rules so it wins the equal-span tie-break; the `**` delimiters stay `punctuation.delimiter`
- [x] a link label outside strong emphasis still paints `markup.link.label`
- [x] node tests cover both captures, and the out-of-scope test no longer lists thematic breaks as `text`
- [x] `node --test`, `npm run lint`, `npm run types` pass
