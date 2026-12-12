import { cache } from "react";
import { HomePage } from "@/components/HomePage";
import { buildMetadata } from "@/content/metadata";
import { publishedContent } from "@/content/published";
import { getPublishedProjects } from "@/editorial/public-projects";
import { getPublishedSite } from "@/editorial/public-site";

// A página e seus metadados compartilham a mesma leitura só nesta requisição.
const readSite = cache(async () => {
  const result = await getPublishedSite();
  return result.ok ? result.data : null;
});

export async function generateMetadata() {
  return buildMetadata(publishedContent(await readSite(), []));
}

export default async function Page() {
  const [fields, projects] = await Promise.all([readSite(), getPublishedProjects()]);
  return (
    <HomePage
      content={publishedContent(fields, projects.ok ? projects.data : [])}
      projectsUnavailable={!projects.ok}
    />
  );
}
