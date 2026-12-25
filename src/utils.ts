interface OptionSuccess<T> {
  ok: true;
  value: T;
}

interface OptionError {
  ok: false;
  error: unknown;
}

export type Option<T> = OptionSuccess<T> | OptionError;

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
