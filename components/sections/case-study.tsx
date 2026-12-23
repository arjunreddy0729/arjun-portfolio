"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Github } from "lucide-react";
import type { ReactNode } from "react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { ActionLink } from "@/components/widgets/action-link";
import { BeforeAfterBars } from "@/components/widgets/before-after-bars";
import { BrowserFrame } from "@/components/widgets/browser-frame";
import { PermissionDemo } from "@/components/widgets/permission-demo";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import type { ProjectItem } from "@/types/project";

/** The long version of one project: problem, design, results, and limits. */
export function CaseStudy({ slug }: { slug: string }) {
    const { content, language } = useLanguage();
    const labels = content.case_study;
    const projects: ProjectItem[] = content.projects.items;

    const index = projects.findIndex((item) => item.slug === slug);
    const project = projects[index];
    const next = projects[(index + 1) % projects.length];
    const { problem, steps, decisions, results, results_link, experiment, limits } = project.case_study;

    return (
        <main className="relative bg-background pb-20 pt-28 text-foreground sm:pt-32 lg:pb-28">
            <article className="container mx-auto flex max-w-6xl flex-col gap-20 px-container lg:gap-28">

                <header className="flex flex-col gap-8">
                    <Link
                        href={`/${language}#projects`}
                        className="group flex w-fit items-center gap-2 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft aria-hidden className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                        {labels.back}
                    </Link>
                    <div className="flex flex-col gap-5">
                        <p className="text-muted-foreground">
                            {project.category} · {project.year}
                        </p>
                        <h1 className="text-5xl font-bold leading-none tracking-tighter sm:text-7xl lg:text-8xl">{project.title}</h1>
                        <p className="max-w-3xl text-xl leading-relaxed text-foreground/85 lg:text-2xl lg:leading-relaxed">{project.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {project.demo && (
                            <ActionLink href={project.demo} variant="solid">
                                {content.projects.live_demo}
                                <ArrowUpRight aria-hidden className="h-4 w-4" />
                            </ActionLink>
                        )}
                        <ActionLink href={project.repo}>
                            {content.projects.source_code}
                            <Github aria-hidden className="h-4 w-4" />
                        </ActionLink>
                    </div>
                    <p className="text-sm text-muted-foreground">{project.stack.join("  ·  ")}</p>
                </header>

                {project.recording && <PermissionDemo recording={project.recording} />}
                {project.screenshot && (
                    <BrowserFrame screenshot={project.screenshot} sizes="(max-width: 1152px) 100vw, 1152px" priority />
                )}

                <Section title={labels.problem}>
                    <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
                        {problem.map((item) => (
                            <Point key={item.title} title={item.title}>{item.detail}</Point>
                        ))}
                    </div>
                </Section>

                <Section title={labels.steps}>
                    <ol className="flex flex-col">
                        {steps.map((step, i) => (
                            <li key={step.title} className="relative flex gap-5 pb-8 last:pb-0 sm:gap-6">
                                {i < steps.length - 1 && (
                                    <span aria-hidden className="absolute bottom-0 left-[1.125rem] top-9 w-px bg-border" />
                                )}
                                <span
                                    className={cn(
                                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold",
                                        step.key ? "bg-signal text-background" : "border border-foreground/25 text-foreground",
                                    )}
                                >
                                    {i + 1}
                                </span>
                                <div className="flex flex-col gap-1 pt-1">
                                    <h3 className="text-xl font-semibold leading-snug tracking-tight">
                                        {step.title}{" "}
                                        {step.key && <span className="ml-2 align-middle text-sm font-medium text-signal">{labels.key_step}</span>}
                                    </h3>
                                    <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">{step.detail}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </Section>

                <Section title={labels.decisions}>
                    <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
                        {decisions.map((item) => (
                            <Point key={item.title} title={item.title}>{item.detail}</Point>
                        ))}
                    </div>
                </Section>

                <Section title={labels.results}>
                    <dl className="divide-y divide-border border-y border-border">
                        {results.map((item) => (
                            <div key={item.label} className="grid items-baseline gap-x-8 gap-y-1 py-5 sm:grid-cols-[10rem_1fr]">
                                <dt className="text-3xl font-bold tracking-tight">{item.value}</dt>
                                <dd className="text-lg leading-snug">
                                    {item.label}
                                    <span className="mt-1 block text-base text-muted-foreground">{item.note}</span>
                                </dd>
                            </div>
                        ))}
                    </dl>
                    {results_link && (
                        <a
                            href={results_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
                        >
                            {labels.results_link}
                            <ArrowUpRight aria-hidden className="h-4 w-4" />
                        </a>
                    )}
                </Section>

                {experiment && (
                    <BlurReveal>
                        <section className="grid gap-10 rounded-2xl border border-border bg-card/60 p-6 sm:p-10 lg:grid-cols-2 lg:gap-16 lg:p-12">
                            <div className="flex flex-col gap-4">
                                <h2 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{experiment.title}</h2>
                                <p className="text-lg leading-relaxed text-muted-foreground">{experiment.detail}</p>
                            </div>
                            <div className="flex flex-col justify-center gap-6">
                                <BeforeAfterBars experiment={experiment} />
                                <p className="text-sm leading-relaxed text-muted-foreground">{experiment.footnote}</p>
                            </div>
                        </section>
                    </BlurReveal>
                )}

                <Section title={labels.limits}>
                    <ul className="flex max-w-3xl flex-col gap-4 text-lg leading-relaxed text-muted-foreground">
                        {limits.map((limit) => (
                            <li key={limit} className="border-l-2 border-border pl-5">{limit}</li>
                        ))}
                    </ul>
                </Section>

                <nav aria-label={labels.next} className="border-t border-border pt-10">
                    <Link href={`/${language}/work/${next.slug}`} className="group flex items-center justify-between gap-6">
                        <span className="flex flex-col gap-2">
                            <span className="text-sm text-muted-foreground">{labels.next}</span>
                            <span className="text-3xl font-bold tracking-tighter sm:text-5xl">{next.title}</span>
                        </span>
                        <ArrowRight aria-hidden className="h-8 w-8 shrink-0 transition-transform group-hover:translate-x-1" />
                    </Link>
                </nav>
            </article>
        </main>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <BlurReveal>
            <section className="grid gap-x-16 gap-y-8 lg:grid-cols-[15rem_1fr]">
                <h2 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{title}</h2>
                <div className="min-w-0">{children}</div>
            </section>
        </BlurReveal>
    );
}

function Point({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <h3 className="text-xl font-semibold leading-snug tracking-tight">{title}</h3>
            <p className="text-lg leading-relaxed text-muted-foreground">{children}</p>
        </div>
    );
}
