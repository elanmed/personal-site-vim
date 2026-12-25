const MARKDOWN_TYPE = "text/markdown";

export function acceptsMarkdown(header: string | undefined): boolean {
  if (header === undefined) return false;

  return header.split(",").some((entry) => {
    const params = new URLSearchParams(
      entry
        .split(";")
        .map((part) => part.trim().toLowerCase())
        .join("&"),
    );

    if (!params.has(MARKDOWN_TYPE)) return false;

    const q = params.get("q");
    return q === null || Number(q) > 0;
  });
}
