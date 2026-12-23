import { APP_CONFIG } from "@/lib/constants";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import { getProject, getProjects } from "@/lib/projects";
import { SHARE_SIZE, shareCard } from "@/lib/share-card";

export const alt = "Project case study";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getProjects().map((project) => ({ lang: DEFAULT_LOCALE, slug: project.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = getProject((await params).slug)!;

  return shareCard({
    prompt: `how does ${project.title.toLowerCase()} work?`,
    title: project.title,
    body: project.tagline,
    footer: `Case study by ${APP_CONFIG.PERSON}`,
  });
}
