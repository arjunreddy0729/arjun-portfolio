import content from "@/contents/en.json";
import type { ProjectItem } from "@/types/project";

/** Projects straight from the content file, for pages and images built on the server. */
export const getProjects = () => content.projects.items as unknown as ProjectItem[];

export const getProject = (slug: string) => getProjects().find((project) => project.slug === slug);
