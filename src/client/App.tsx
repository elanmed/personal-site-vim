import { useEffect, useState } from "@tanstack/redact";
import { Grid } from "#src/client/Grid.tsx";
import { Error } from "#src/client/Error.tsx";
import { pageSchema } from "#src/shared/schema.ts";
import type { Page } from "#src/shared/types.ts";

// 1. **Boot from data** — `main.tsx` parses `#page-data` into a `Page` and passes it down to `Grid` (leave the 404 shell's missing `#page-data` alone; that's the server's case).

function usePageData() {
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const pageDataEl = document.getElementById("page-data");
    if (pageDataEl === null) {
      setError(true);
      return;
    }
    const parsedPageData = pageSchema.safeParse(pageDataEl.innerText);
    if (!parsedPageData.success) {
      setError(true);
      return;
    }
    setData(parsedPageData.data);
  }, []);

  return { data, error };
}

export function App() {
  const pageData = usePageData();

  if (pageData.error) return <Error />;
  if (pageData.data === null) return null;

  return <Grid page={pageData.data} />;
}
