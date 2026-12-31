import { join } from "node:path";
import { createElement, Fragment } from "@tanstack/redact";
import { renderToStaticMarkup } from "@tanstack/redact/server";
import { assertAtRuntime } from "#src/shared/asserts.ts";
import { fsDeps } from "#src/server/deps.ts";
import { DIST_DIR } from "#src/server/paths.ts";
import type { Page } from "#src/shared/types.ts";

const TITLE_MARKER = "<!--page-title-->";
const HEAD_MARKER = "<!--page-head-->";
const BODY_MARKER = "<!--page-body-->";
const SCREEN_READER_CLASS = "screen-reader-document";
const MARKERS = [TITLE_MARKER, HEAD_MARKER, BODY_MARKER];

export interface ShellFill {
  title: string;
  description: string;
  markdownUrl: string;
  page: Page;
  screenReaderDocument: string;
}

interface ShellHeadProps {
  description: string;
  markdownUrl: string;
  page: Page;
}

/*
<meta name="description" content="A site" />
<noscript>
  <meta http-equiv="refresh" content="0; url=/markdown/index.md" />
</noscript>
<script type="application/json" id="page-data">
  {"title":"Personal site","description":"A site","lines":[]}
</script>
*/
function ShellHead({ description, markdownUrl, page }: ShellHeadProps) {
  return createElement(
    Fragment,
    null,
    createElement("meta", { name: "description", content: description }),
    createElement(
      "noscript",
      null,
      createElement("meta", {
        httpEquiv: "refresh",
        content: `0; url=${markdownUrl}`,
      }),
    ),
    createElement("script", {
      type: "application/json",
      id: "page-data",
      dangerouslySetInnerHTML: { __html: embedPage(page) },
    }),
  );
}

/*
<main class="screen-reader-document">
  <h1>Hey there</h1>
</main>
<noscript>
  <a href="/markdown/index.md">
    This page in markdown
  </a>
</noscript>
*/
interface ShellBodyProps {
  markdownUrl: string;
  screenReaderDocument: string;
}

function ShellBody({ markdownUrl, screenReaderDocument }: ShellBodyProps) {
  return createElement(
    Fragment,
    null,
    createElement("main", {
      className: SCREEN_READER_CLASS,
      dangerouslySetInnerHTML: { __html: screenReaderDocument },
    }),
    createElement(
      "noscript",
      null,
      createElement("a", { href: markdownUrl }, "This page in markdown"),
    ),
  );
}

export function readShell(): string {
  return fsDeps.readFileSync(join(DIST_DIR, "index.html")).toString();
}

export function renderShell(shell: string, fill: ShellFill): string {
  assertMarkers(shell);

  const head = renderToStaticMarkup(
    createElement(ShellHead, {
      description: fill.description,
      markdownUrl: fill.markdownUrl,
      page: fill.page,
    }),
  );

  const title = renderToStaticMarkup(createElement("title", null, fill.title));

  const body = renderToStaticMarkup(
    createElement(ShellBody, {
      markdownUrl: fill.markdownUrl,
      screenReaderDocument: fill.screenReaderDocument,
    }),
  );

  return shell
    .replace(TITLE_MARKER, () => title)
    .replace(HEAD_MARKER, () => head)
    .replace(BODY_MARKER, () => body);
}

export function renderNotFoundShell(shell: string): string {
  assertMarkers(shell);

  return shell
    .split("\n")
    .filter((line) => !MARKERS.some((marker) => line.includes(marker)))
    .join("\n");
}

function assertMarkers(shell: string): void {
  for (const marker of MARKERS) {
    assertAtRuntime(shell.includes(marker));
  }
}

function embedPage(page: Page): string {
  return JSON.stringify(page).replaceAll("<", "\\u003c");
}
