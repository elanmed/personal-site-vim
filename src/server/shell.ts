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
const NOT_FOUND = "not found";
const MARKERS = [TITLE_MARKER, HEAD_MARKER, BODY_MARKER];

export interface ShellFill {
  title: string;
  description: string;
  page: Page;
  screenReaderDocument: string;
}

interface ShellHeadProps {
  description: string;
  page: Page;
}

/*
<meta name="description" content="A site" />
<script type="application/json" id="page-data">
  {"title":"Personal site","description":"A site","lines":[]}
</script>
*/
function ShellHead({ description, page }: ShellHeadProps) {
  return createElement(
    Fragment,
    null,
    createElement("meta", { name: "description", content: description }),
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
*/
interface ShellBodyProps {
  screenReaderDocument: string;
}

function ShellBody({ screenReaderDocument }: ShellBodyProps) {
  return createElement(
    Fragment,
    null,
    createElement("main", {
      className: SCREEN_READER_CLASS,
      dangerouslySetInnerHTML: { __html: screenReaderDocument },
    }),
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
      page: fill.page,
    }),
  );

  const title = renderToStaticMarkup(createElement("title", null, fill.title));

  const body = renderToStaticMarkup(
    createElement(ShellBody, {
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

  const body = renderToStaticMarkup(
    createElement("noscript", null, createElement("main", null, NOT_FOUND)),
  );

  return shell
    .replace(BODY_MARKER, () => body)
    .split("\n")
    .filter(
      (line) => !line.includes(TITLE_MARKER) && !line.includes(HEAD_MARKER),
    )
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
