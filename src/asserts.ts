import assert from "node:assert";

// Something we know to be true that the type checker cannot see, e.g. indexing
// an array whose length we just checked. Narrows the type; never a guard.
export function assertAtBuildtime(value: boolean): asserts value {
  assert(value);
}

// A function's requirement that cannot be expressed as a type, e.g. the caller
// must pass a tree parsed from this exact text. Guards against misuse.
export function assertAtRuntime(value: boolean): asserts value {
  assert(value);
}
