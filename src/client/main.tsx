import { createRoot } from "@tanstack/redact/dom-client";
import { App } from "#src/client/App.tsx";
import { parsePageData } from "#src/client/page-data.ts";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("missing #root");
}

const pageDataElement = document.getElementById("page-data");
const pageData = parsePageData(
  pageDataElement === null ? null : pageDataElement.textContent,
);

createRoot(root).render(<App pageData={pageData} />);
