import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/sections/case-study";
import { APP_CONFIG } from "@/lib/constants";
import { getProject, getProjects } from "@/lib/projects";

type Props = { params: Promise<{ lang: string; slug: string }> };

export function generateStaticParams() {
  return getProjects().map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const project = getProject(slug);
  if (!project) return {};

  const title = `${project.title} | ${APP_CONFIG.PERSON}`;
  return {
    title,
    description: project.tagline,
    alternates: { canonical: `/${lang}/work/${slug}` },
    openGraph: { type: "article", title, description: project.tagline, url: `/${lang}/work/${slug}` },
  };
}

export default async function WorkPage({ params }: Props) {
  const { slug } = await params;
  if (!getProject(slug)) notFound();

  return <CaseStudy slug={slug} />;
}
