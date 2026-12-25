import { createRoot } from "@tanstack/redact/dom-client";
import { App } from "#src/client/App.tsx";

const root = document.getElementById("root");

if (root === null) {
  throw new Error("missing #root");
}

createRoot(root).render(<App />);
root.setAttribute("data-app-ready", "");
