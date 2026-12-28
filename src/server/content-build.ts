import { extname, join, relative } from "node:path";
import { fsDeps } from "#src/server/deps.ts";
import { splitFrontmatter } from "#src/server/frontmatter.ts";
import { assertNoTabs, parseDocument } from "#src/server/markdown.ts";
import {
  routeTableFor,
  writePageArtifact,
} from "#src/server/page-artifacts.ts";
import { CONTENT_DIR } from "#src/server/paths.ts";
import type { Page } from "#src/shared/types.ts";

const HEADER = [
  "**[elanmed.dev](/)** · [resume](/resume) · [blog](/blog)",
  "",
  "---",
  "",
];

interface ContentFile {
  absPath: string;
  relPath: string;
}

export function buildContent(): void {
  const files = listContentFiles();
  const routeTable = routeTableFor(files.map(({ relPath }) => relPath));

  for (const file of files) {
    const raw = fsDeps.readFileSync(file.absPath);
    const page = parsePage(file.relPath, {
      raw: raw.toString(),
      routeTable,
    });
    writePageArtifact({ relPath: file.relPath, page, markdown: raw });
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

interface ParsePageOptions {
  raw: string;
  routeTable: ReadonlySet<string>;
}

function parsePage(
  relPath: string,
  { raw, routeTable }: ParsePageOptions,
): Page {
  try {
    assertNoTabs(raw);

    const { frontmatter, body } = splitFrontmatter(raw);
    assertHeader(body);
    const document = parseDocument(body, { relPath, routeTable });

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

function assertHeader(body: string): void {
  const rows = body.split("\n").slice(0, HEADER.length);

  if (rows.join("\n") !== HEADER.join("\n")) {
    throw new Error("missing header");
  }
}
