import { createElement, Fragment } from "@tanstack/redact";
import { renderToStaticMarkup } from "@tanstack/redact/server";
import { assertAtRuntime } from "#src/asserts.ts";
import type { Page } from "#src/types.ts";

const TITLE_MARKER = "<!--page-title-->";
const HEAD_MARKER = "<!--page-head-->";
const BODY_MARKER = "<!--page-body-->";

export interface ShellFill {
  title: string;
  description: string;
  markdownUrl: string;
  page: Page;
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
<noscript>
  <a href="/markdown/index.md">
    This page in markdown
  </a>
</noscript>
*/
function ShellBody({ markdownUrl }: { markdownUrl: string }) {
  return createElement(
    "noscript",
    null,
    createElement("a", { href: markdownUrl }, "This page in markdown"),
  );
}

export function renderShell(shell: string, fill: ShellFill): string {
  for (const marker of [TITLE_MARKER, HEAD_MARKER, BODY_MARKER]) {
    assertAtRuntime(shell.includes(marker));
  }

  const head = renderToStaticMarkup(
    createElement(ShellHead, {
      description: fill.description,
      markdownUrl: fill.markdownUrl,
      page: fill.page,
    }),
  );

  const title = renderToStaticMarkup(createElement("title", null, fill.title));

  const body = renderToStaticMarkup(
    createElement(ShellBody, { markdownUrl: fill.markdownUrl }),
  );

  return shell
    .replace(TITLE_MARKER, () => title)
    .replace(HEAD_MARKER, () => head)
    .replace(BODY_MARKER, () => body);
}

function embedPage(page: Page): string {
  return JSON.stringify(page).replaceAll("<", "\\u003c");
}
