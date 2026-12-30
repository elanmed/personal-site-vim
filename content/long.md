---
title: A long document
description: A long markdown document for scrolling, wrapping and geometry work.
---

**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)
---

# A long document

This page exists so there is something tall to scroll. It has enough paragraphs, headings, lists, quotes and code blocks that the wrapped grid runs well past a single screen at any sensible font size, which makes it useful for checking the virtualizer, the scroll container and the status row against a real document.

## One

Every paragraph here is ordinary prose. It has no special structure, no clever markup, and nothing that would make wrapping behave differently from any other paragraph on the site. It is long enough to wrap several times and short enough that the breaks land in obvious places.

- a list item that is short
- a list item that runs long enough to wrap onto a second Row, which is the interesting case for a list
- another short one

## Two

Some **bold** text, some _italic_ text, some `inline code`, and a [link](https://example.com) all in one paragraph, so a wrapped Row has to carry several groups at once.

> A blockquote wraps like everything else, because a Line carries no kind.

## Three

1. The first numbered item
2. The second numbered item, which is long enough to wrap and therefore shows how a continuation Row starts at column zero with no indent
3. The third

```ts
const wrap = (line: Line, cols: number): WrappedRow[] => {
  const rows: WrappedRow[] = [];
  return rows;
};
```

## Four

A paragraph of filler prose. Reading is what this site is for, so the filler should still be readable: complete sentences, a reasonable rhythm, no repeated noise. The point is only that there is a lot of it.

## Five

Another paragraph, longer than the last one, with a few commas, a semicolon; and a dash — all of which are ordinary characters that occupy a cell and wrap like any other character. Nothing here needs special handling.

## Six

- one
- two
- three

A paragraph after a list. Lists and paragraphs are just Lines once the parser is done with them, so the wrap does not know or care where they came from.

## Seven

Text that mentions a token longer than the row width to make the edge break visible: hereitisaverylongidentifierwithoutanyspacesatallinitokay.

## Eight

### A third-level heading

The heading above is shorter than the column count and stays on one Row. A heading that is much too long for the column count wraps greedily like prose, which is the behaviour the parser's Line shape implies.

## Nine

> Quoting again, because a long document should have more than one quote, and this one wraps a couple of times.

## Ten

Ordinary prose, ordinary wrapping, ordinary scrolling. The document keeps going for a while so that the scroll bar has somewhere to travel.

## Eleven

1. one
2. two
3. three
4. four

## Twelve

A short paragraph.

## Thirteen

A much longer paragraph that goes on and on so that at forty columns it takes four or five Rows and at eighty columns it takes two or three. Which is the whole point of measuring the cell and reflowing: the same Line becomes a different number of Rows depending on the width of the box.

## Fourteen

```
plain code block
no highlighting
just glyphs
```

## Fifteen

Some final filler: the end of the document is near but not yet here, so read a little more, scroll a little further, and watch the Rows come and go.

## Sixteen

- bullet
- bullet
- bullet

## Seventeen

The penultimate section is a short one, deliberately, so the layout has a mix of long and short Lines.

## Eighteen

The last section. Everything above wraps, everything below is the end of the file, and the last Row is the closing line of this sentence.

