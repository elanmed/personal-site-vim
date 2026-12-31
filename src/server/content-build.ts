import { dirname, extname, join, relative } from "node:path";
import { fsDeps } from "#src/server/deps.ts";
import { splitFrontmatter } from "#src/server/frontmatter.ts";
import type { LinkContext } from "#src/server/links.ts";
import {
  assertNoTabs,
  documentFromParse,
  parseMarkdown,
} from "#src/server/markdown.ts";
import type { PageArtifact } from "#src/server/page-artifacts.ts";
import {
  routeFor,
  routeTableFor,
  writePageArtifact,
} from "#src/server/page-artifacts.ts";
import { CONTENT_DIR, PUBLIC_DIR } from "#src/server/paths.ts";
import { renderScreenReaderDocument } from "#src/server/screen-reader-document.ts";
import type { Page } from "#src/shared/types.ts";
import { tryCatch } from "#src/shared/utils.ts";

const BLOG_INDEX = "blog/index.md";

const HEADER = ["[elanmed.dev](/) · [blog](/blog)", "---", ""];

interface ContentFile {
  absPath: string;
  relPath: string;
}

export function buildContent(): void {
  const files = listContentFiles();
  const routeTable = routeTableFor(files.map(({ relPath }) => relPath));
  const publicFiles = listPublicFiles();

  const artifacts = files.map((file) => {
    const raw = fsDeps.readFileSync(file.absPath);
    const { page, screenReaderDocument } = parsePage({
      raw: raw.toString(),
      relPath: file.relPath,
      routeTable,
      publicFiles,
    });

    return {
      relPath: file.relPath,
      page,
      markdown: raw,
      screenReaderDocument,
    };
  });

  assertBlogListLinksEveryPost(artifacts);

  for (const artifact of artifacts) writePageArtifact(artifact);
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

function listPublicFiles(): Set<string> {
  const files = new Set<string>();

  for (const entry of fsDeps.readdirSync(PUBLIC_DIR, {
    withFileTypes: true,
    recursive: true,
  })) {
    if (entry.isDirectory()) continue;

    const absPath = join(entry.parentPath, entry.name);
    files.add(join("/", relative(PUBLIC_DIR, absPath)));
  }

  return files;
}

interface ParsePageOptions extends LinkContext {
  raw: string;
}

interface ParsedPage {
  page: Page;
  screenReaderDocument: string;
}

function parsePage({
  raw,
  relPath,
  routeTable,
  publicFiles,
}: ParsePageOptions): ParsedPage {
  const result = tryCatch(() => {
    assertNoTabs(raw);

    const { frontmatter, body } = splitFrontmatter(raw);
    assertHeader(body);
    const linkContext = { relPath, routeTable, publicFiles };
    const parse = parseMarkdown(body, linkContext);
    const document = documentFromParse(parse);

    return {
      page: {
        title: frontmatter.title,
        description: frontmatter.description,
        lines: document.lines,
      },
      screenReaderDocument: renderScreenReaderDocument(parse),
    };
  });

  if (!result.ok) {
    const { error } = result;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${relPath}: ${message}`, { cause: error });
  }

  return result.value;
}

function assertHeader(body: string): void {
  const rows = body.split("\n").slice(0, HEADER.length);

  if (rows.join("\n") !== HEADER.join("\n")) {
    throw new Error("missing header");
  }
}

function assertBlogListLinksEveryPost(artifacts: PageArtifact[]): void {
  const posts = artifacts.filter(({ relPath }) => isPost(relPath));
  if (posts.length === 0) return;

  const index = artifacts.find(({ relPath }) => relPath === BLOG_INDEX);
  const linked =
    index === undefined ? new Set<string>() : linkTargets(index.page);

  for (const { relPath } of posts) {
    if (linked.has(routeFor(relPath))) continue;

    throw new Error(`${relPath}: missing link in ${BLOG_INDEX}`);
  }
}

function isPost(relPath: string): boolean {
  return dirname(relPath) === dirname(BLOG_INDEX) && relPath !== BLOG_INDEX;
}

function linkTargets(page: Page): Set<string> {
  const targets = new Set<string>();

  for (const row of page.lines) {
    for (const cell of row) {
      if (cell.link !== undefined) targets.add(cell.link);
    }
  }

  return targets;
}
