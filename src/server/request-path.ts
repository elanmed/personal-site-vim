import { tryCatch } from "#src/shared/utils.ts";

const BASE = "http://localhost";

export type ResolvedRequestPath =
  | { kind: "pathname"; pathname: string }
  | { kind: "redirect"; location: string }
  | { kind: "invalid" };

export function resolveRequestPath(url: string): ResolvedRequestPath {
  const parsed = tryCatch(() => new URL(url, BASE));
  if (!parsed.ok) return { kind: "invalid" };

  const decoded = tryCatch(() => decodeURIComponent(parsed.value.pathname));
  if (!decoded.ok) return { kind: "invalid" };

  if (decoded.value !== "/" && decoded.value.endsWith("/")) {
    return {
      kind: "redirect",
      location: decoded.value.slice(0, -1),
    };
  }

  return { kind: "pathname", pathname: decoded.value };
}
