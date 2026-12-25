import { pageSchema } from "#src/shared/schema.ts";
import type { Page } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";

export type PageData =
  { kind: "page"; page: Page } | { kind: "not-found" } | { kind: "invalid" };

export function parsePageData(raw: string | null): PageData {
  if (raw === null) return { kind: "not-found" };

  const parsed = tryCatch(() => JSON.parse(raw) as unknown);
  if (!parsed.ok) return { kind: "invalid" };

  const result = pageSchema.safeParse(parsed.value);
  if (!result.success) return { kind: "invalid" };

  return { kind: "page", page: result.data };
}
