# 03: Header build check

Blocked by: 01

## What to build

A content-build rule that every `content/**/*.md` opens with the four-row **Header** block, so a page cannot drift from the canonical navigation.

## Acceptance criteria

- [x] the build compares the first four **MdRows** against the canonical block: `**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)`, blank, `---`, blank
- [x] a file that does not match fails the build with `<file>: missing header`
- [x] the check runs for every content file walk, including nested directories
- [x] node tests cover a valid file and a file missing the block or with a row out of order
- [x] `node --test`, `npm run lint`, `npm run types` pass
