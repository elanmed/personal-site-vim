# 03: Header build check

Blocked by: 01

## What to build

A content-build rule that every `content/**/*.md` opens with the four-row **Header** block, so a page cannot drift from the canonical navigation.

## Acceptance criteria

- [ ] the build compares the first four **MdRows** against the canonical block: `**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)`, blank, `---`, blank
- [ ] a file that does not match fails the build with `<file>: missing header`
- [ ] the check runs for every content file walk, including nested directories
- [ ] node tests cover a valid file and a file missing the block or with a row out of order
- [ ] `node --test`, `npm run lint`, `npm run types` pass
