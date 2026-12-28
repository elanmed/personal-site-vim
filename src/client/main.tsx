import { createRoot } from "@tanstack/redact/dom-client";
import { App } from "#src/client/App.tsx";
import { parsePageData } from "#src/client/page-data.ts";
import { tryCatchAsync } from "#src/shared/utils.ts";

const GRID_FONT_FACES = ['400 20px "Comic Mono"', '700 20px "Comic Mono"'];

const root = document.getElementById("root");

if (root === null) {
  throw new Error("missing #root");
}

const pageDataElement = document.getElementById("page-data");
const pageData = parsePageData(
  pageDataElement === null ? null : pageDataElement.textContent,
);

await tryCatchAsync(
  Promise.all(GRID_FONT_FACES.map((face) => document.fonts.load(face))),
);

createRoot(root).render(<App pageData={pageData} />);
