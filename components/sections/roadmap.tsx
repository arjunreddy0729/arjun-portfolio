"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { useLanguage } from "@/providers/language-provider";
import type { RoadmapItem } from "@/types/project";

/** Five years on one line: across the screen on laptops, down it on phones. */
export default function Roadmap() {
    const { content } = useLanguage();
    const trackRef = useRef<HTMLOListElement>(null);

    const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start 85%", "end 55%"] });
    const progress = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });

    return (
        <section className="relative w-full overflow-hidden border-t border-border container-void bg-background text-foreground">
            <div className="container mx-auto px-container">
                <SectionHeading chapter="roadmap" title={content.roadmap.title}>
                    {content.roadmap.description}
                </SectionHeading>

                <ol ref={trackRef} className="relative grid gap-10 pl-8 lg:grid-cols-5 lg:gap-8 lg:pl-0 lg:pt-10">
                    <span aria-hidden className="absolute bg-border max-lg:bottom-2 max-lg:left-[5px] max-lg:top-2 max-lg:w-px lg:left-0 lg:right-0 lg:top-[5px] lg:h-px" />
                    <motion.span
                        aria-hidden
                        style={{ scaleY: progress }}
                        className="absolute bottom-2 left-[5px] top-2 w-px origin-top bg-foreground lg:hidden"
                    />
                    <motion.span
                        aria-hidden
                        style={{ scaleX: progress }}
                        className="absolute left-0 right-0 top-[5px] hidden h-px origin-left bg-foreground lg:block"
                    />

                    {content.roadmap.items.map((item: RoadmapItem, index: number) => (
                        <li key={item.id} className="relative">
                            <span aria-hidden className="absolute -left-8 top-2.5 h-[11px] w-[11px] rounded-full border-2 border-foreground bg-background lg:-top-10 lg:left-0" />
                            <BlurReveal delay={index * 0.08} className="flex flex-col gap-2">
                                <span className="font-editorial text-4xl font-semibold italic leading-none tracking-tight xl:text-5xl">
                                    {item.year}
                                </span>
                                <h3 className="mt-1 text-lg font-semibold leading-snug">{item.title}</h3>
                                <p className="leading-relaxed text-muted-foreground">{item.description}</p>
                            </BlurReveal>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
