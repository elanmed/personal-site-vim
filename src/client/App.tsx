import { Grid } from "#src/client/Grid.tsx";
import { InvalidPage } from "#src/client/InvalidPage.tsx";
import { NotFound } from "#src/client/NotFound.tsx";
import type { PageData } from "#src/client/page-data.ts";

interface Props {
  pageData: PageData;
}

export function App({ pageData }: Props) {
  if (pageData.kind === "not-found") return <NotFound />;
  if (pageData.kind === "invalid") return <InvalidPage />;
  return <Grid page={pageData.page} />;
}
