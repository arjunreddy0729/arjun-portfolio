import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import { getProjects } from "@/lib/projects";

export default function sitemap(): MetadataRoute.Sitemap {
  const home = `${SITE_URL}/${DEFAULT_LOCALE}`;
  return [
    { url: home, priority: 1 },
    ...getProjects().map((project) => ({ url: `${home}/work/${project.slug}`, priority: 0.8 })),
  ];
}
