import { Grid } from "#src/client/Grid.tsx";
import type { PageData } from "#src/client/page-data.ts";

interface AppProps {
  pageData: PageData;
}

export function App({ pageData }: AppProps) {
  if (pageData.kind === "not-found") return <NotFound />;
  if (pageData.kind === "invalid") return <InvalidPage />;

  return <Grid page={pageData.page} />;
}

function NotFound() {
  return <main>not found</main>;
}

function InvalidPage() {
  return <main>invalid page data</main>;
}
