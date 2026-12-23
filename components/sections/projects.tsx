"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Github } from "lucide-react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { ActionLink } from "@/components/widgets/action-link";
import { BrowserFrame } from "@/components/widgets/browser-frame";
import { PermissionDemo } from "@/components/widgets/permission-demo";
import { RepoActivity } from "@/components/widgets/repo-activity";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import type { ProjectItem } from "@/types/project";

export default function Projects() {
    const { content } = useLanguage();

    return (
        <section className="relative w-full container-void bg-background text-foreground">
            <div className="container mx-auto px-container">
                <SectionHeading chapter="projects" title={content.projects.title}>
                    {content.projects.intro}
                </SectionHeading>

                <div className="flex flex-col gap-24 lg:gap-32 xl:gap-40">
                    {content.projects.items.map((project: ProjectItem, index: number) => (
                        <ProjectShowcase key={project.id} project={project} flipped={index % 2 === 1} />
                    ))}
                </div>
            </div>
        </section>
    );
}

/**
 * One project: what it is, proof that it works, and the thing itself. The
 * visual sits between the pitch and the details on phones, and beside both on
 * wide screens, where the outer rows keep the text centred against it.
 */
function ProjectShowcase({ project, flipped }: { project: ProjectItem; flipped: boolean }) {
    const { content, language } = useLanguage();
    const caseStudy = `/${language}/work/${project.slug}`;
    const textColumn = flipped ? "lg:col-start-8" : "lg:col-start-1";

    return (
        <article className="grid gap-y-8 lg:grid-cols-12 lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-12 xl:gap-x-16">
            <BlurReveal className={cn("flex flex-col gap-4 lg:col-span-5 lg:row-start-2", textColumn)}>
                <p className="text-sm text-muted-foreground">
                    {project.category} · {project.year}
                </p>
                <h3 className="text-4xl font-bold leading-none tracking-tighter sm:text-5xl xl:text-6xl">
                    <Link href={caseStudy} className="transition-opacity hover:opacity-75">
                        {project.title}
                    </Link>
                </h3>
                <p className="text-lg leading-relaxed text-foreground/85 xl:text-xl">{project.tagline}</p>
            </BlurReveal>

            <BlurReveal
                className={cn(
                    "lg:col-span-7 lg:row-span-4 lg:row-start-1 lg:self-center",
                    flipped ? "lg:col-start-1" : "lg:col-start-6",
                )}
            >
                {project.recording && <PermissionDemo recording={project.recording} />}
                {project.screenshot && <BrowserFrame screenshot={project.screenshot} />}
            </BlurReveal>

            <BlurReveal className={cn("flex flex-col gap-7 lg:col-span-5 lg:row-start-3", textColumn)}>
                <dl className="flex flex-col divide-y divide-border border-y border-border">
                    {project.proof.map((point) => (
                        <div key={point.label} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-4 py-3.5">
                            <dt className="text-xl font-bold tracking-tight text-foreground">{point.value}</dt>
                            <dd className="leading-snug text-muted-foreground">{point.label}</dd>
                        </div>
                    ))}
                </dl>

                <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap gap-3">
                        <ActionLink href={caseStudy} variant="solid">
                            {content.projects.read_more}
                            <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </ActionLink>
                        {project.demo && (
                            <ActionLink href={project.demo}>
                                {content.projects.live_demo}
                                <ArrowUpRight aria-hidden className="h-4 w-4" />
                            </ActionLink>
                        )}
                        <ActionLink href={project.repo}>
                            {content.projects.source_code}
                            <Github aria-hidden className="h-4 w-4" />
                        </ActionLink>
                    </div>
                    <RepoActivity repo={project.repo} />
                </div>
            </BlurReveal>
        </article>
    );
}
