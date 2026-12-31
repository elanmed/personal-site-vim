interface OptionSuccess<T> {
  ok: true;
  value: T;
}

interface OptionError {
  ok: false;
  error: unknown;
}

export type Option<T> = OptionSuccess<T> | OptionError;

export function toJsonPath(path: string): string {
  return swapExtension(path, ".json");
}

export function toMdPath(path: string): string {
  return swapExtension(path, ".md");
}

export function toHtmlPath(path: string): string {
  return swapExtension(path, ".html");
}

const EXTERNAL_SCHEMES = ["http://", "https://", "mailto:"];

export function isExternalUrl(value: string): boolean {
  return EXTERNAL_SCHEMES.some((scheme) => value.startsWith(scheme));
}

export function stripPathExtension(path: string): string {
  for (const ext of [".md", ".json"]) {
    if (path.endsWith(ext)) return path.slice(0, -ext.length);
  }

  return path;
}

function swapExtension(path: string, ext: string): string {
  return `${stripPathExtension(path)}${ext}`;
}

export function isNullish(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

export function isExisty<T>(value: T): value is NonNullable<T> {
  return value !== null && value !== undefined;
}

export function tryCatch<T>(cb: () => T): Option<T> {
  try {
    const result = cb();
    return { ok: true, value: result };
  } catch (err) {
    return { ok: false, error: err };
  }
}

export async function tryCatchAsync<T>(
  promise: Promise<T>,
): Promise<Option<T>> {
  try {
    const result = await promise;
    return { ok: true, value: result };
  } catch (err) {
    return { ok: false, error: err };
  }
}
