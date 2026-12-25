import type { Page } from "#src/shared/types.ts";

interface Props {
  page: Page;
}
export function Grid({ page }: Props) {
  return (
    <main
      style={{
        color: "inherit",
        fontFamily: '"Comic Mono", monospace',
        padding: 8,
        whiteSpace: "pre",
      }}
    >
      {"# Personal site\n\nDummy grid component."}
    </main>
  );
}
