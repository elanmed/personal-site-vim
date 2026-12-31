## Agent skills

### Issue tracker

Issues are local markdown files under `docs/issues/`. See `docs/agents/issue-tracker.md`.

Decision tickets and the wayfinder map are never deleted — resolved tickets stay as the record of the decisions.

### Triage labels

The five canonical role strings; a ticket's status is the filename suffix (`READY-FOR-AGENT`/`RESOLVED`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. See `docs/agents/domain.md`.

### Files

Prefer adding code and tests to an existing file over creating a new one. Create a new file only when no existing module is the right home.

### String handling

Avoid regular expressions — use plain string operations (`endsWith`, `slice`, `split`, `join`) unless the regex is really simple.

### Error handling

Use `tryCatch` / `tryCatchAsync` from `src/shared/utils.ts` instead of `try`/`catch` blocks — they return an `Option<T>` to branch on.

### Control flow

Avoid a ternary when you can return early instead — guard the fallback with an `if (...) return ...;`, then return the happy path.

### Function signatures

A function takes at most two arguments. With more than two values to pass, the second argument is an object: `fn(mainThing, options)` when one argument is the main subject, otherwise a single object holding everything.

### Object construction

Don't spread objects to build a new one — write out the fields, unless the object is too large to reconstruct or is a dynamic bag (a headers record, a `Record<string, string>` options object).

### Component props

Declare props as an interface named `<Component>Props` directly above the component, destructured in the signature:

```tsx
interface GridProps {
  page: Page;
}

export function Grid({ page }: GridProps) {
```

### Test style

Node-tier tests use `describe`/`it` from `node:test`: a top-level `describe("#<function name>")`, and a nested `describe("when <situation>")` per case with one `it` inside. When a situation would hold a single `it`, collapse the pair into one `it("...")` unless the combined line gets long.

- Tests never touch the real filesystem: production code reads files through `fsDeps` (`src/server/deps.ts`); a test calls `setupTestContext()` (`src/server/test-helpers.ts`) to mock the deps onto the in-memory `testFs`, seeding it with `testFs._files.set(...)` and `testFs._dirs.add(...)`. Pure functions take no deps — import and call them directly
- All changes must have test coverage
- Don't test zod schemas — a schema is self-describing; test the behaviour that consumes it
- Extract a helper into `src/server/test-helpers.ts` once more than one test file uses it; a helper only one test file uses belongs in that file
- When moving a function between files, move its tests to the new file's test file too
- Prefer `assert.deepEqual` over several individual field assertions — check the whole object in one call
- Never write `as unknown as ...` casts inline in tests — put the cast in a helper and call that
- Inline expected values as literals instead of interpolating or recomputing them from the code under test
- Never assert `assert.ok(value.includes(...))` — assert on the whole string with `assert.equal`
- Never paper over a possibly-undefined value with `?? ""` (or similar) — assert it exists with `assert.ok(x !== undefined)`, then use it directly
- Never throw an error in a test to narrow a nullable value — assert it exists with `expect(...).not.toBeNull()` (or `assert.ok(x !== undefined)`), then return early if the type checker still needs the narrowing
- Only use `===` and `!==`; never `==`, `!=`, or truthy/falsy coercions. Use `!` only on boolean expressions
- Geometry and cursor tests open each `it` with a comment drawing the ScreenRows: one quoted row per line, `[x]` bracketing the cursor's MdCell, `[ ]` for col 0 of an empty or all-blank row, `→` marking the move, prose on indented lines
- For sequential mocks prefer array-based helpers over manual call-count tracking; avoid call-count assertions unless the count itself is the behaviour under test
- Mock built-ins with `mock.method` from `node:test`; restore with `mock.restoreAll()` in `afterEach`

### State and refs

Prefer state over refs — state is more predictable. Use a ref only for a DOM handle or when a value must persist without triggering a re-render.

### Assertions

`src/shared/asserts.ts` has two asserts, both narrowing types:

- `assertAtBuildtime(value)` — something we know is true but the type checker can't see (indexing into an array whose length we checked). Makes the type checker happy.
- `assertAtRuntime(value)` — a function's requirement that can't be expressed as a type (the argument must be in the state the caller promises). Guards against misuse of the function.

### Memoization

The React Compiler memoizes the client: components and the `use-*.ts` hooks alike.

- Write the work plainly and let the compiler memoize it: `memo`, `useMemo` and `useCallback` are rejected by lint across `src/client/**/*.{ts,tsx}`. A genuine exception is a lint-disable comment naming why the compiler cannot see the work.
- `"use no memo"` is temporary and must carry a comment naming its blocker.

### Platform and client runtime

- macOS and Linux only — no Windows, so no CRLF handling anywhere.
- The client runs on TanStack Redact, not React: import from `@tanstack/redact` (`dom-client`, `server`), never `react` or `react-dom`. `@types/react` stays in devDeps for JSX typechecking only.
