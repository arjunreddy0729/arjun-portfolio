"use client";

import type { ReactNode } from "react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { ChapterLabel, type Chapter } from "@/components/layout/chapter-label";
import { cn } from "@/lib/utils";

/** Chapter label, title, and one line of intro: the same opening for every section. */
export function SectionHeading({
    chapter,
    title,
    children,
    className,
}: {
    chapter: Chapter;
    title: string;
    children?: ReactNode;
    className?: string;
}) {
    return (
        <BlurReveal className={cn("mb-10 md:mb-14 flex flex-col gap-4", className)}>
            <ChapterLabel chapter={chapter} />
            <h2 className="title">{title}</h2>
            {children && (
                <p className="max-w-xl text-lg md:text-xl leading-relaxed text-muted-foreground">{children}</p>
            )}
        </BlurReveal>
    );
}
