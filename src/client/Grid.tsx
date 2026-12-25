import { useLayoutEffect } from "@tanstack/redact";
import type { Page } from "#src/shared/types.ts";

interface Props {
  page: Page;
}

export function Grid({ page }: Props) {
  useLayoutEffect(() => {
    document.getElementById("root")?.setAttribute("data-app-ready", "");
  }, []);

  return (
    <main
      style={{
        color: "inherit",
        fontFamily: '"Comic Mono", monospace',
        padding: 8,
        whiteSpace: "pre",
      }}
    >
      {page.lines
        .map((line) => line.map((cell) => cell.ch).join(""))
        .join("\n")}
    </main>
  );
}
