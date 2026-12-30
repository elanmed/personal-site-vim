# Word classes for w, b and e

Type: grilling Blocked by: 05

## Question

Decision 05 fixed a **Word** as a maximal non-blank run — vim's `W`/`B`/`E` rule — so `w`, `b` and `e` carry punctuation along with the keyword it touches: in `foo(bar)` the first `w` lands on `bar`, and no motion ever stops on a bracket. What is a **Word** instead, which motions use it, and what do they do at an empty **MdRow**?

## Answer

A **Word** is a maximal run of **MdCells** of one class, vim's default `iskeyword` rule:

- **keyword** — any Unicode letter or digit, or `_`;
- **punctuation** — any other non-blank **MdCell**, so `-->` is one **Word** and `(` is its own;
- blank — separates **Words** and is never part of one.

Thus `foo(bar)` is `foo`, `(`, `bar`, `)`.

**Scope.** One definition for all three motions — `w`, `b` and `e` — since `b` reads the same classes and would otherwise skip over the punctuation `w` and `e` stop inside.

**Empty MdRows.** `w` stops at each empty **MdRow** it crosses, at column 0 of that blank **ScreenRow**; the next `w` moves on to the next **Word**. `e` and `b` cross an empty **MdRow** without stopping, as in vim. The rest of the rule is unchanged: the **Document** is one stream, Line boundaries and blank **MdRows** are crossed as whitespace, and every motion clamps at the **Document** ends.

**Deliberately not done.** No ADR: the rule is easy to take back out, and this ticket is the record of the reversal. Supersedes the whitespace-run word clause of decision 05.

