"use client";

import { Fragment } from "react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { CourtGallery } from "@/components/widgets/court-gallery";
import { useLanguage } from "@/providers/language-provider";
import type { ExperienceItem } from "@/types/project";

export default function Experience() {
    const { content } = useLanguage();

    return (
        <section className="relative w-full overflow-hidden border-t border-border container-void bg-background text-foreground">
            <div className="container mx-auto px-container">
                <SectionHeading chapter="experience" title={content.experience.title}>
                    {content.experience.description}
                </SectionHeading>

                <div className="border-b border-border">
                    {content.experience.items.map((item: ExperienceItem) => (
                        <Fragment key={item.id}>
                            <BlurReveal>
                                <article className="grid gap-x-16 gap-y-5 border-t border-border py-10 lg:grid-cols-[17rem_1fr] xl:py-14">
                                    <div className="flex flex-col gap-2">
                                        <p className="font-mono text-sm uppercase tracking-wider text-foreground/85">{item.period}</p>
                                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                            {item.current && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-signal" />}
                                            {item.current ? `${item.type}, current` : item.type}
                                        </p>
                                    </div>

                                    <div className="flex flex-col gap-6">
                                        <div className="flex flex-col gap-1.5">
                                            <h3 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl xl:text-4xl">
                                                {item.role}
                                            </h3>
                                            <p className="text-muted-foreground md:text-lg">
                                                <span className="text-foreground">{item.company}</span>
                                                {" · "}
                                                {item.focus}
                                            </p>
                                        </div>

                                        {item.roles && (
                                            <ul className="flex max-w-3xl flex-col gap-2 rounded-xl border border-border bg-card/50 px-5 py-4 text-sm">
                                                {item.roles.map((role) => (
                                                    <li key={role.title} className="flex flex-col justify-between gap-x-6 sm:flex-row">
                                                        <span className="text-foreground/90">{role.title}</span>
                                                        <span className="shrink-0 text-muted-foreground">{role.period}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        <ul className="flex max-w-3xl flex-col gap-3.5">
                                            {item.points.map((point, index) => (
                                                <li key={index} className="leading-relaxed text-muted-foreground">
                                                    {point}
                                                </li>
                                            ))}
                                        </ul>

                                        <p className="text-sm text-muted-foreground">{item.tags.join("  ·  ")}</p>
                                    </div>
                                </article>
                            </BlurReveal>
                            {item.gallery && <CourtGallery gallery={item.gallery} />}
                        </Fragment>
                    ))}
                </div>
            </div>
        </section>
    );
}
