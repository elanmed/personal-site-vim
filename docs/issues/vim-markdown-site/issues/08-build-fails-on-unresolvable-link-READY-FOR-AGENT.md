# 08: Build fails on an unresolvable internal link

Blocked by: 07

## What to build

The build refusing an internal link target that does not resolve against the route table: non-zero exit, error naming the source file and the target.

## Acceptance criteria

- [ ] a missing internal target fails the build with a non-zero exit, the error naming the source file and the target (§14.4)
- [ ] node tests cover the failure (§19.2)
