"use client";

import { useState } from "react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { Cite } from "@/components/widgets/cite";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import type { SkillGroup, SkillSource } from "@/types/project";

/**
 * Skills with footnotes. Each number points at the project or job where the
 * skill was used, and picking a source lights up everything used there.
 */
export default function Stack() {
    const { content } = useLanguage();
    const { intro, items, sources, sources_title, show_all, also, also_title } = content.stack;
    const [source, setSource] = useState<number | null>(null);

    return (
        <section className="relative w-full overflow-hidden border-t border-border container-void bg-background text-foreground">
            <div className="container mx-auto px-container">
                <SectionHeading chapter="stack" title={content.stack.title}>
                    {intro}
                </SectionHeading>

                <BlurReveal className="mb-12 flex flex-wrap items-center gap-2">
                    <span className="mr-2 text-sm text-muted-foreground">{sources_title}</span>
                    {sources.map((item: SkillSource) => (
                        <button
                            key={item.id}
                            type="button"
                            aria-pressed={source === item.id}
                            onClick={() => setSource(source === item.id ? null : item.id)}
                            className={cn(
                                "flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                                source === item.id
                                    ? "border-foreground bg-foreground text-background"
                                    : "border-border text-foreground/85 hover:border-foreground/40",
                            )}
                        >
                            <Cite n={item.id} className={source === item.id ? "bg-background text-foreground" : undefined} />
                            {item.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setSource(null)}
                        className={cn(
                            "h-11 cursor-pointer px-3 text-sm text-muted-foreground underline-offset-4 transition-opacity hover:underline",
                            source === null && "pointer-events-none opacity-0",
                        )}
                        tabIndex={source === null ? -1 : 0}
                        aria-hidden={source === null}
                    >
                        {show_all}
                    </button>
                </BlurReveal>

                <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
                    {items.map((group: SkillGroup) => (
                        <BlurReveal key={group.title} className="flex flex-col gap-5">
                            <h3 className="eyebrow">{group.title}</h3>
                            <ul className="flex flex-wrap gap-x-7 gap-y-3">
                                {group.items.map((skill) => {
                                    const muted = source !== null && !skill.used_in.includes(source);
                                    return (
                                        <li
                                            key={skill.name}
                                            className={cn(
                                                "flex items-start gap-1.5 text-xl font-medium tracking-tight transition-opacity duration-300 xl:text-2xl",
                                                muted && "opacity-25",
                                            )}
                                        >
                                            {skill.name}
                                            <span className="flex gap-0.5 pt-0.5">
                                                {skill.used_in.map((id) => (
                                                    <Cite key={id} n={id} active={id === source} />
                                                ))}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </BlurReveal>
                    ))}
                </div>

                <BlurReveal className="mt-14 border-t border-border pt-6">
                    <p className="max-w-3xl leading-relaxed text-muted-foreground">
                        <span className="font-medium text-foreground">{also_title}:</span> {also.join(", ")}.
                    </p>
                </BlurReveal>
            </div>
        </section>
    );
}
