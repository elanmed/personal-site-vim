# TypeScript and lint configuration

Type: grilling
Status: resolved

## Question

How do the copied lasso configs become this repo's TypeScript and lint setup?

Settled: `tsconfig.json` and `eslint.config.mjs` are copied from lasso (`/root/.dotfiles/lasso/.local/lib/lasso`) — TypeScript 6, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `module: preserve`, `noEmit`; eslint with `strictTypeChecked` + `stylisticTypeChecked`, `strict-boolean-expressions`, `import-x/no-cycle`, `import-x/order`, `padding-line-between-statements`; Prettier with the empty `.prettierrc`.

Decide: how the React + Vite client fits (lasso's tsconfig has `lib: ["ESNext"]`, `types: ["node"]`, no `jsx`; its eslint config matches only `**/*.ts`): whether one tsconfig gains `jsx: "react-jsx"` and the DOM lib, or a client tsconfig extends a verbatim server tsconfig; whether `types` gains `vite/client`; which paths are included (`src`, `scripts`, `e2e`, `content`?); whether eslint gains a `**/*.tsx` block and `eslint-plugin-react-hooks`; and the npm scripts (`lint`, `types`, `test`, `test:e2e`, `format`/`format:check`).

## Answer

**`tsconfig.json`** — lasso's file copied verbatim, plus `"jsx": "react-jsx"`, `lib: ["ESNext", "DOM", "DOM.Iterable"]`, `types: ["node", "vite/client"]`, and `include` covering `src`, `scripts`, `e2e`. One tsconfig for server, scripts and client. Lasso's strictness is kept in full: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `module: preserve`, `noEmit`.

**`eslint.config.mjs`** — lasso's file copied verbatim, with the type-aware block widened from `**/*.ts` to `**/*.{ts,tsx}` and `eslint-plugin-react-hooks` recommended added for `**/*.tsx`. `projectService: true`, `strictTypeChecked` + `stylisticTypeChecked`, `strict-boolean-expressions`, `import-x/no-cycle`, `import-x/order`, `padding-line-between-statements` and the `**/*.test.ts` override unchanged.

**Scripts** — `lint`, `types` (one `tsc`), `test` (`node --test`), `test:e2e` (`playwright test`), `prettier-check`, `prettier-format`, `ci` (test, lint, types, prettier-check). The testing ticket's `typecheck` is amended to `types`.

**Versions and package setup** — lasso's versions verbatim where the packages overlap (TypeScript `^6`, eslint `^10`, `@eslint/js`, `eslint-plugin-import-x`, `eslint-import-resolver-typescript`, `typescript-eslint` `^8`, prettier `^3`), with the client and test packages added on top (`vite`, `react`, `react-dom`, `@tanstack/redact`, `@tanstack/react-virtual`, `@playwright/test`, `eslint-plugin-react-hooks`). pnpm, `"type": "module"`, `engines.node >= 24`.

**Prettier** — `.prettierrc` is `{ "proseWrap": "never" }` (the one deliberate deviation from lasso's `{}`), so hard-wrapped prose in `content/*.md` is joined back to one line and authored lines match logical Lines.
