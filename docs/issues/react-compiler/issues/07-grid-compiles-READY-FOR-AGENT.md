# 07: Grid compiles

Blocked by: 06

## What to build

With `useVirtualizer` gone, `Grid` drops its `"use no memo"` directive and compiles like every other client component; its two manual `useMemo` calls go with it. No component in the client is exempt from the compiler.

## Acceptance criteria

- [ ] `Grid` carries no `"use no memo"` directive
- [ ] `Grid`'s compiled output carries a memo cache, and `useMemo` is no longer imported by the client
- [ ] `npm run build` passes with the panic threshold in force, and no component is skipped
- [ ] the Playwright grid specs pass unchanged
