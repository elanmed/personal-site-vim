import { dirname, extname, join, relative } from "node:path";
import { fsDeps } from "#src/server/deps.ts";
import { splitFrontmatter } from "#src/server/frontmatter.ts";
import { assertNoTabs, parseDocument } from "#src/server/markdown.ts";
import { CONTENT_DIR, MARKDOWN_DIR, PAGES_DIR } from "#src/server/paths.ts";
import { routeFor } from "#src/server/page-routes.ts";
import type { Page } from "#src/shared/types.ts";
import { toJsonPath } from "#src/shared/utils.ts";

interface ContentFile {
  absPath: string;
  relPath: string;
}

export function buildContent(): void {
  const files = listContentFiles();
  const routes = new Map<string, string>();

  for (const file of files) {
    const route = routeFor(file.relPath);
    const existing = routes.get(route);

    if (existing !== undefined) {
      throw new Error(
        `duplicate route ${route}: ${existing} and ${file.relPath}`,
      );
    }

    routes.set(route, file.relPath);
  }

  for (const file of files) {
    writeArtifacts(file);
  }
}

function listContentFiles(): ContentFile[] {
  const files: ContentFile[] = [];

  for (const entry of fsDeps.readdirSync(CONTENT_DIR, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (entry.isDirectory()) continue;

    const absPath = join(entry.parentPath, entry.name);
    const relPath = relative(CONTENT_DIR, absPath);

    if (extname(entry.name) !== ".md") {
      throw new Error(`content/: only .md files are allowed, found ${relPath}`);
    }

    if (relPath !== relPath.toLowerCase()) {
      throw new Error(`content/: routes must be lowercase, found ${relPath}`);
    }

    files.push({ absPath, relPath });
  }

  return files.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function writeArtifacts({ absPath, relPath }: ContentFile): void {
  const raw = fsDeps.readFileSync(absPath);
  const page = parsePage(relPath, raw.toString());

  const markdownPath = join(MARKDOWN_DIR, relPath);
  fsDeps.mkdirSync(dirname(markdownPath), { recursive: true });
  fsDeps.writeFileSync(markdownPath, raw);

  const pagePath = join(PAGES_DIR, toJsonPath(relPath));
  fsDeps.mkdirSync(dirname(pagePath), { recursive: true });
  fsDeps.writeFileSync(pagePath, `${JSON.stringify(page, null, 2)}\n`);
}

function parsePage(relPath: string, raw: string): Page {
  try {
    assertNoTabs(raw);

    const { frontmatter, body } = splitFrontmatter(raw);
    const document = parseDocument(body, relPath);

    return {
      title: frontmatter.title,
      description: frontmatter.description,
      lines: document.lines,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${relPath}: ${message}`, { cause: error });
  }
}
