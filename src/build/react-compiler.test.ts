import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import {
  clientModulePath,
  compileClientModule,
} from "#src/build/react-compiler.ts";
import { tryCatchAsync } from "#src/shared/utils.ts";

const COMPONENT = `import { useState } from "@tanstack/redact";

export function Widget({ label }: { label: string }) {
  const [count, setCount] = useState(0);

  return (
    <button onClick={() => setCount(count + 1)}>
      {label} {count}
    </button>
  );
}
`;

const HOOK = `import { useCallback } from "@tanstack/redact";

export function useIncrement(count: number) {
  return useCallback(() => count + 1, [count]);
}
`;

const HOOKLESS_HOOK = `export function useRows(count: number) {
  return (offset: number) => count + offset;
}
`;

const INCOMPATIBLE_COMPONENT = `import { useVirtualizer } from "@tanstack/react-virtual";

export function Rows({ count }: { count: number }) {
  const virtualizer = useVirtualizer({ count });

  return <div>{virtualizer.getVirtualItems().length}</div>;
}
`;

function importLines(code: string): string[] {
  return code.split("\n").filter((line) => line.startsWith("import "));
}

describe("#compileClientModule", () => {
  beforeEach(() => {
    mock.method(console, "log", () => undefined);
    mock.method(console, "error", () => undefined);
    mock.method(console, "warn", () => undefined);
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("compiles a component so its memo cache comes from react/compiler-runtime", async () => {
    const code = await compileClientModule(COMPONENT, "src/client/Widget.tsx");

    assert.deepEqual(importLines(code), [
      'import { c as _c } from "react/compiler-runtime";',
      'import { useState } from "@tanstack/redact";',
    ]);
  });

  it("compiles a .ts hook module", async () => {
    const code = await compileClientModule(HOOK, "src/client/use-increment.ts");

    assert.deepEqual(importLines(code), [
      'import { c as _c } from "react/compiler-runtime";',
      'import { useCallback } from "@tanstack/redact";',
    ]);
  });

  it("leaves a hook that calls no hook without a memo cache, logging nothing", async () => {
    const logged: string[] = [];
    const capture = (message: string) => {
      logged.push(message);
    };
    mock.method(console, "log", capture);
    mock.method(console, "warn", capture);
    mock.method(console, "error", capture);

    const code = await compileClientModule(
      HOOKLESS_HOOK,
      "src/client/use-rows.ts",
    );

    assert.deepEqual(importLines(code), []);
    assert.deepEqual(logged, []);
  });

  it("rejects a component that calls an incompatible library, logging the compiler's diagnostic", async () => {
    const logged: string[] = [];
    mock.method(console, "error", (message: string) => {
      logged.push(message);
    });

    const result = await tryCatchAsync(
      compileClientModule(INCOMPATIBLE_COMPONENT, "/site/src/client/Rows.tsx"),
    );

    assert.deepEqual(logged, [
      "[react-compiler] CompileError /site/src/client/Rows.tsx:3:7 — Use of incompatible library",
    ]);
    assert.equal(result.ok, false);
    assert.ok(result.error instanceof Error);
    assert.deepEqual(
      result.error.message
        .split("\n")
        .filter((line) => line.startsWith("Compilation Skipped")),
      ["Compilation Skipped: Use of incompatible library"],
    );
  });
});

describe("#clientModulePath", () => {
  const CLIENT_DIR = "/site/src/client/";

  it("gives the query-free path of a .ts or .tsx module under the client directory", () => {
    assert.deepEqual(
      [
        clientModulePath("/site/src/client/Grid.tsx", CLIENT_DIR),
        clientModulePath("/site/src/client/use-notice.ts", CLIENT_DIR),
        clientModulePath("/site/src/client/App.tsx?t=1234", CLIENT_DIR),
      ],
      [
        "/site/src/client/Grid.tsx",
        "/site/src/client/use-notice.ts",
        "/site/src/client/App.tsx",
      ],
    );
  });

  it("gives nothing for a module outside the client directory or not a .ts/.tsx module", () => {
    assert.deepEqual(
      [
        clientModulePath("/site/src/server/handler.ts", CLIENT_DIR),
        clientModulePath("/site/src/client-utils/links.ts", CLIENT_DIR),
        clientModulePath("/site/node_modules/x/index.ts", CLIENT_DIR),
        clientModulePath("/site/src/client/styles.css", CLIENT_DIR),
      ],
      [null, null, null, null],
    );
  });
});
