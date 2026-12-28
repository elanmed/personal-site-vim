# 08: Measure the grid in the measurement module

Blocked by: none

## What to build

The probe-based measurement currently sitting untested in the component file moves to the measurement module, beside the other geometry pure functions, so the cell-size and container-box arithmetic has a node test.

It keeps its contract: given the container, the scroll box and the probe element, it yields the **Cell size** and the **Container box**, or nothing when any of the three is missing.

## Acceptance criteria

- [ ] the measurement is a pure export of the measurement module, taking the three elements, and yields the cell size and container box or nothing
- [ ] a missing element of any of the three yields nothing rather than throwing
- [ ] the cell size divides the probe's rendered width by the probe text's length and adds the horizontal padding; the height is the probe's rendered height plus the vertical padding
- [ ] the container box takes the scroll box's client width and the container's client height less the grid's vertical padding
- [ ] the grid's layout store calls it from the measurement module; no behaviour of the store changes
- [ ] node tests cover the missing-element case and the measured case with fake elements, asserting the whole result with `deepEqual`
- [ ] `npm run test`, `lint`, `types`, `prettier-check` pass, and the Playwright grid specs pass
