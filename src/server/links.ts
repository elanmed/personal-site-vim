import { dirname, join } from "node:path";
import { routeFor } from "#src/server/page-artifacts.ts";
import type { LinkTarget } from "#src/shared/types.ts";
import { isExternalUrl } from "#src/shared/utils.ts";

export interface LinkContext {
  relPath: string;
  routeTable: ReadonlySet<string>;
  publicFiles: ReadonlySet<string>;
}

// The target stamped on a link's chars (§14.2).
export function linkTarget(
  destination: string,
  { relPath, routeTable, publicFiles }: LinkContext,
): LinkTarget | undefined {
  const dest = stripAngles(destination);

  if (dest.startsWith("#")) return undefined;

  if (isExternalUrl(dest)) return { href: dest, newTab: true };

  if (dest.startsWith("/")) {
    if (routeTable.has(dest)) return { href: dest, newTab: false };
    if (publicFiles.has(dest)) return { href: dest, newTab: true };

    throw new Error(`unknown link target ${dest}`);
  }

  if (!dest.endsWith(".md")) return undefined;

  const targetPath = join(dirname(relPath), dest);
  if (targetPath === ".." || targetPath.startsWith("../")) return undefined;

  const route = routeFor(targetPath);
  if (!routeTable.has(route)) {
    throw new Error(`unknown link target ${route} (from ${dest})`);
  }

  return { href: route, newTab: false };
}

function stripAngles(destination: string): string {
  return destination.startsWith("<") && destination.endsWith(">")
    ? destination.slice(1, -1)
    : destination;
}
