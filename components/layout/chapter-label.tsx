"use client";

import { useLanguage } from "@/providers/language-provider";

/** Section keys, in page order. The position sets the chapter number. */
const CHAPTERS = [
    "about",
    "stack",
    "projects",
    "architecture",
    "experience",
    "roadmap",
    "certifications",
    "assistant",
    "contact",
] as const;

export type Chapter = (typeof CHAPTERS)[number];

/** "03 ──── SELECTED WORK" above each section heading. */
export function ChapterLabel({ chapter }: { chapter: Chapter }) {
    const { content } = useLanguage();
    const number = String(CHAPTERS.indexOf(chapter) + 1).padStart(2, "0");
    const name: string = content?.chapters?.[chapter] ?? chapter;

    return (
        <span className="flex items-center gap-3 text-[11px] md:text-xs font-mono uppercase tracking-[0.3em] text-muted-foreground">
            <span className="text-foreground">{number}</span>
            <span className="h-px w-10 md:w-14 bg-border" />
            <span>{name}</span>
        </span>
    );
}
