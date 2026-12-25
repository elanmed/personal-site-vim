import { mock } from "node:test";
import { fsDeps } from "#src/deps.ts";

interface FakeFsDeps {
  _files: Map<string, string>;
  _dirs: Set<string>;
  _restore: () => void;
  readFile: (
    path: string,
    options?: { encoding?: BufferEncoding | null } | BufferEncoding,
  ) => Promise<Buffer | string>;
}

const EXCLUDED_KEYS = ["_files", "_dirs", "_restore"];

export function makeErrnoError(
  code: string,
  message = code,
): NodeJS.ErrnoException {
  const err = new Error(message) as NodeJS.ErrnoException;
  err.code = code;
  return err;
}

function makeFakeFsDeps(): FakeFsDeps {
  const _files = new Map<string, string>();
  const _dirs = new Set<string>();

  return {
    _files,
    _dirs,
    readFile: (path, options) => {
      if (_dirs.has(path)) {
        return Promise.reject(
          makeErrnoError(
            "EISDIR",
            `EISDIR: illegal operation on a directory: ${path}`,
          ),
        );
      }

      const content = _files.get(path);

      if (content === undefined) {
        return Promise.reject(
          makeErrnoError("ENOENT", `ENOENT: no such file: ${path}`),
        );
      }

      return Promise.resolve(
        typeof options === "string" ? content : Buffer.from(content),
      );
    },
    _restore: () => {
      _files.clear();
      _dirs.clear();
    },
  };
}

export const testFs = makeFakeFsDeps();

export function setupTestContext(): void {
  testFs._restore();

  for (const key of Object.keys(testFs)) {
    if (EXCLUDED_KEYS.includes(key)) continue;

    mock.method(
      fsDeps,
      key as keyof typeof fsDeps,
      testFs[key as keyof typeof testFs] as never,
    );
  }
}
