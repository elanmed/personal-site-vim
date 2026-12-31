import { dirname, extname, join, relative } from "node:path";
import { fsDeps } from "#src/server/deps.ts";
import {
  MARKDOWN_DIR,
  PAGES_DIR,
  SCREEN_READER_DIR,
} from "#src/server/paths.ts";
import { describeIssues, pageSchema } from "#src/shared/schema.ts";
import type { Page } from "#src/shared/types.ts";
import {
  stripPathExtension,
  toHtmlPath,
  toJsonPath,
  toMdPath,
} from "#src/shared/utils.ts";

export const markdownMirror = {
  prefix: "/markdown/",
  dir: MARKDOWN_DIR,
} as const;

export interface PageArtifact {
  relPath: string;
  page: Page;
  markdown: Buffer;
  screenReaderDocument: string;
}

export function routeFor(relPath: string): string {
  const withoutExt = stripPathExtension(relPath);

  if (withoutExt === "index") return join("/", "");
  if (withoutExt.endsWith("/index")) {
    return join("/", withoutExt.slice(0, withoutExt.lastIndexOf("/index")));
  }

  return join("/", withoutExt);
}

export function markdownUrlFor(relPath: string): string {
  return `${markdownMirror.prefix}${toMdPath(relPath)}`;
}

export function routeTableFor(relPaths: string[]): Set<string> {
  const sources = routeSources();

  for (const relPath of relPaths) sources.claim(relPath);

  return sources.routes();
}

export function writePageArtifact({
  relPath,
  page,
  markdown,
  screenReaderDocument,
}: PageArtifact): void {
  const markdownPath = markdownPathFor(relPath);
  fsDeps.mkdirSync(dirname(markdownPath), { recursive: true });
  fsDeps.writeFileSync(markdownPath, `${markdown.toString().trimEnd()}\n\n`);

  const pagePath = join(PAGES_DIR, toJsonPath(relPath));
  fsDeps.mkdirSync(dirname(pagePath), { recursive: true });
  fsDeps.writeFileSync(pagePath, `${JSON.stringify(page, null, 2)}\n`);

  const screenReaderPath = screenReaderPathFor(relPath);
  fsDeps.mkdirSync(dirname(screenReaderPath), { recursive: true });
  fsDeps.writeFileSync(screenReaderPath, screenReaderDocument);
}

export function readPageArtifacts(): PageArtifact[] {
  const sources = routeSources();
  const artifacts: PageArtifact[] = [];

  for (const entry of fsDeps.readdirSync(PAGES_DIR, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (entry.isDirectory()) continue;

    if (extname(entry.name) !== ".json") {
      throw new Error(
        `dist/pages/: only .json files are allowed, found ${entry.name}`,
      );
    }

    const pagePath = join(entry.parentPath, entry.name);
    const pageRelPath = relative(PAGES_DIR, pagePath);
    sources.claim(pageRelPath);

    const relPath = toMdPath(pageRelPath);

    artifacts.push({
      relPath,
      page: readPage(pagePath, pageRelPath),
      markdown: fsDeps.readFileSync(markdownPathFor(relPath)),
      screenReaderDocument: fsDeps
        .readFileSync(screenReaderPathFor(relPath))
        .toString(),
    });
  }

  return artifacts;
}

function readPage(pagePath: string, pageRelPath: string): Page {
  const raw = fsDeps.readFileSync(pagePath).toString();
  const result = pageSchema.safeParse(JSON.parse(raw) as unknown);

  if (!result.success) {
    throw new Error(
      `dist/pages/${pageRelPath}: invalid page: ${describeIssues(result.error)}`,
    );
  }

  return result.data;
}

interface RouteSources {
  claim: (relPath: string) => void;
  routes: () => Set<string>;
}

function routeSources(): RouteSources {
  const claimed = new Map<string, string>();

  return {
    claim: (relPath) => {
      const route = routeFor(relPath);
      const existing = claimed.get(route);

      if (existing !== undefined) {
        throw new Error(`duplicate route ${route}: ${existing} and ${relPath}`);
      }

      claimed.set(route, relPath);
    },
    routes: () => new Set(claimed.keys()),
  };
}

function markdownPathFor(relPath: string): string {
  return join(markdownMirror.dir, toMdPath(relPath));
}

function screenReaderPathFor(relPath: string): string {
  return join(SCREEN_READER_DIR, toHtmlPath(relPath));
}
