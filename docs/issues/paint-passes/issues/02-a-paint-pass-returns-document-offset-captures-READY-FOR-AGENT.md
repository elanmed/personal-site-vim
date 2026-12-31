# 02: a paint pass returns document-offset captures

**What to build:** a **Paint pass** as the module's shape — `(source, blockTree, inlines) => Capture[]`, every capture in **Document** offsets — with the three passes (block, inline, code) converted, the offset shift written once, and the base capture's rank drawn from a named scale the highlighter owns instead of the literal `-1` written in the fence pass.

**Blocked by:** 01

- [ ] A capture carries `{ group, rank, start, end }` in **Document** offsets; a pass is never handed an origin to add back
- [ ] The block, inline and code passes are functions of the same shape
- [ ] The base `text` capture of a highlighted fence takes the highlighter's base rank, and no module outside the highlighter writes that rank's value
- [ ] The paint rule and the resulting **Highlight groups** are bit-for-bit the mask they are today: every existing fence, inline and block assertion passes unchanged
- [ ] The offset shift from a sub-span (an inline parse, a fence's content) is written once and used by both producers
- [ ] A pass is assertable on its own: a test feeds a parsed **Document** and asserts **Document**-offset captures as literals
- [ ] Each supported **Fence language** still resolves and highlights exactly as before

## Comments
