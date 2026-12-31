# Spec: Paint passes

The domain vocabulary (**Document**, **MdRow**, **MdCell**, **Highlight group**, **Fence language**, **Paint pass**) is defined in [GLOSSARY.md](../../../GLOSSARY.md); this spec uses those terms and no synonyms.

## Problem Statement

A **Document**'s **Highlight groups** are painted in three passes — block, inline, then code — and the rules that make the three fit together live in three different modules.

The pass list is assembled by the caller: `markdown.ts` builds `paint(source.length, [block, inline, code])` itself, so the rule that the code pass runs last is a line in the module that also parses inlines, resolves links and builds **MdRows**. The rule that a highlighted fence's `text` base capture ranks below every query pattern is a comment in `highlights.ts` and a magic number written in `fences.ts`: `pattern: -1`, a value whose meaning has to be read somewhere else to be understood. The offset shift that puts a pass's captures in **Document** coordinates is written twice — once for the inline pass, once for the code pass — both rebuilding the same capture field by field.

The highlighter's interface is its internal steps: `visit`, `captures`, `paint` and `HighlightCapture` are exported, and `markdown.ts` imports `visit` from it for three walks that are not highlighting at all (paragraph ownership, link spans, inline parsing). A reader who wants to add a pass, or a language, has to know the pass order (in the caller), the rank convention (a comment) and the shift arithmetic (a helper in each producer).

This is the latest hot spot: four of the last twenty-five commits in this subtree added a language, and each one touched the pass assembly, the grammar map and the base capture.

## Solution

Make a **Paint pass** the module: a pass takes the parsed **Document** — the source, the block tree and the inline parses — and returns its captures already in **Document** offsets, without deciding anything about rank. One highlighter module owns the pass list, the order the passes are laid down in, and the rank rule that puts a base capture beneath its language's tokens, and exposes a single entry point: highlight this **Document**. The shared tree walk moves to its own module, so the highlighter stops exporting a utility the rest of the server borrows.

The three passes, the paint rule (largest span first, then the later pattern) and every supported **Fence language** stay exactly as they are. Nothing a reader sees changes.

## User Stories

1. As a developer adding a fourth pass, I want to write a pass that returns **Document**-coordinate captures and to register it, so that I do not edit the caller's argument list or re-derive the order.
2. As a developer, I want the pass order to be stated in the module that paints, so that "block, inline, then code" cannot drift from the code that depends on it.
3. As a developer, I want the rank rule — a base capture beneath its language's tokens — to have one owner, so that a pass never writes a magic rank by hand.
4. As a developer, I want a pass to return the same shape whether its offsets come from a block node, an inline parse or a fence's content, so that the shift arithmetic is written once.
5. As a developer adding a **Fence language**, I want to edit one module's grammar map and query, so that the next language is mechanical work.
6. As a developer reading the highlighter, I want its interface to be "highlight this **Document**", so that `paint`, `captures` and the capture type are not part of what a caller must know.
7. As a developer, I want the tree walk to live in its own module, so that importing a walker does not mean importing a tree-sitter query.
8. As a developer, I want each pass to stay separately assertable, so that a failing capture is traced to one pass.
9. As a developer, I want every existing fence, inline and block assertion to keep passing, so that this refactor is invisible to a reader.
10. As a reviewer, I want no change to the paint rule, the grammars, the queries or the group vocabulary, so that [ADR 0002](../../adr/0002-code-highlighting-with-tree-sitter.md) is untouched.
11. As a reader, I want every **MdCell** of every page painted exactly as it is today.
12. As a developer, I want the pass tests to assert whole **MdRow** literals through the highlighter, so that the suite describes what a reader sees rather than an intermediate list.

## Implementation Decisions

1. **One highlighter module, one entry point.** `highlightDocument({ source, blockTree, inlines })` returns the **Highlight groups**, one per source offset. The pass list and its order live inside it.
2. **A paint pass is a function of the parsed Document.** `(source, blockTree, inlines) => Capture[]`, each capture in **Document** offsets: `{ group, rank, start, end }`. Offsets are absolute; no pass is handed an origin to add back.
3. **Rank is the highlighter's scale, not a magic number.** A capture carries a rank drawn from a small named scale the highlighter owns — a base rank for a synthetic capture (today `pattern: -1`) and a query rank for a capture a query produced (today the pattern index). The paint rule — largest span first, then the lower rank — is unchanged; a pass never writes `-1`.
4. **The three passes are converted as they are.** Block captures, the per-inline captures shifted by the inline's offset, and the code pass over highlighted fence contents: same queries, same spans, same order.
5. **The shared tree walk moves to `src/server/tree.ts`.** `visit` is imported there by the highlighter, the fence pass and the markdown module; the highlighter stops exporting it.
6. **The shift arithmetic is written once.** Wherever a pass produces captures relative to a sub-span — an inline parse, a fence's content — it shifts through one helper, not a copy per producer.
7. **Queries stay where they are.** `queries/highlights.ts`, `queries/inline-highlights.ts`, `queries/code-highlights.ts` keep their current roles and contents.
8. **No behavioural change.** The same fences, aliases, groups, spans and ranks paint the same cells.
9. **Tests: replace, don't layer.** The tests that asserted a capture list or a `pattern` value move to the highlighter's entry point; the per-language fence assertions stay as they are, since they already assert whole **MdRow** run literals.

## Testing Decisions

- A good test asserts the **MdRow** a reader sees — the label of every character in one literal — through `parseDocument`, which stays the highest seam.
- A pass stays assertable as a pass: feed it a parsed **Document** and assert its captures in **Document** offsets, with expected values written as literals. That is the seam for "which pass claimed this character" when a whole-row literal is too coarse to diagnose a failure.
- Every existing assertion in `markdown.test.ts`, `fences.test.ts` and `highlights.test.ts` must pass without a new expectation being written, since the behaviour does not change. A test that has to change is a signal the refactor moved behaviour.
- The theme-completeness check stays as it is: it asserts the **Highlight group** vocabulary against the palette, which this spec does not touch.

## Out of Scope

- A fourth pass, a new language, or a new grammar.
- Changes to the paint rule (the largest-span-first ordering), the queries, or the eight code groups.
- Highlighting inline code spans.
- Client-side parsing, or any client change.
- Merging the per-language queries into one file.

## Further Notes

- [ADR 0002](../../adr/0002-code-highlighting-with-tree-sitter.md) governs the grammars and the eight code groups; this spec re-organises the passes around them and contradicts nothing in it.
- **Paint pass** joins `GLOSSARY.md` with this spec.
- The [code highlighting effort](../code-highlighting/spec.md) introduced the third pass and its base capture; this spec concentrates the conventions that effort had to spread across three modules.
- Tickets: 01 is a mechanical move, 02 introduces the pass shape and the rank scale, 03 narrows the highlighter's interface to one entry point and trims the tests.
