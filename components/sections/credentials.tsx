"use client";

import { ArrowUpRight, Download } from "lucide-react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { useLanguage } from "@/providers/language-provider";
import type { CertificationItem } from "@/types/project";

export default function Credentials() {
    const { content } = useLanguage();

    return (
        <section className="relative w-full overflow-hidden border-t border-border container-void bg-background text-foreground">
            <div className="container mx-auto px-container">
                <SectionHeading chapter="certifications" title={content.certifications.title}>
                    {content.certifications.description}
                </SectionHeading>

                <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">
                    <BlurReveal className="lg:col-span-7">
                        <ul className="divide-y divide-border border-y border-border">
                            {content.certifications.items.map((item: CertificationItem) => (
                                <li key={item.name} className="flex items-center justify-between gap-6 py-5">
                                    <div className="flex flex-col gap-1">
                                        <h3 className="text-lg font-semibold leading-snug">{item.name}</h3>
                                        <p className="text-sm text-muted-foreground">
                                            {item.issuer} · {item.topics.join(", ")}
                                        </p>
                                    </div>
                                    {item.url && (
                                        <a
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={`${content.certifications.verify} ${item.name}`}
                                            className="group flex h-11 shrink-0 items-center gap-1.5 text-sm font-semibold text-foreground underline-offset-4 hover:underline"
                                        >
                                            {content.certifications.verify}
                                            <ArrowUpRight aria-hidden className="h-4 w-4" />
                                        </a>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </BlurReveal>

                    <BlurReveal className="lg:col-span-5">
                        <div className="flex flex-col items-start gap-6 rounded-2xl border border-border bg-card/60 p-8 xl:p-10">
                            <div className="flex flex-col gap-3">
                                <h3 className="text-3xl font-bold tracking-tight">{content.resume.title}</h3>
                                <p className="text-lg leading-relaxed text-muted-foreground">{content.resume.description}</p>
                            </div>
                            <a
                                href={content.resume.file}
                                download={content.resume.filename}
                                className="inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-colors hover:bg-foreground/85"
                            >
                                {content.resume.cta}
                                <Download aria-hidden className="h-4 w-4" />
                            </a>
                            <span className="text-sm text-muted-foreground">{content.resume.meta}</span>
                        </div>
                    </BlurReveal>
                </div>
            </div>
        </section>
    );
}
