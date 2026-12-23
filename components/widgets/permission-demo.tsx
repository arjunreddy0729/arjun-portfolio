"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Lock, Search } from "lucide-react";
import { Cite } from "@/components/widgets/cite";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";
import type { PermissionRecording, RecordedPassage, RecordedPerson } from "@/types/project";

const STAGGER = 0.12;

/**
 * The same question asked by two people, side by side. The results are
 * recorded from the live demo, so the point still lands when it is asleep.
 */
export function PermissionDemo({ recording }: { recording: PermissionRecording }) {
    const { content } = useLanguage();
    // Phones show one person at a time; wider screens show both.
    const [selected, setSelected] = useState(recording.people[0].id);

    return (
        <figure className="overflow-hidden rounded-2xl border border-border bg-card/70 shadow-[0_24px_80px_-32px_rgba(0,0,0,0.6)]">
            <div className="flex items-start gap-3 border-b border-border px-5 py-4 sm:px-6 sm:py-5">
                <Search aria-hidden className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="text-lg font-medium leading-snug text-foreground">{recording.question}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 border-b border-border p-3 sm:hidden">
                {recording.people.map((person) => (
                    <button
                        key={person.id}
                        type="button"
                        aria-pressed={person.id === selected}
                        onClick={() => setSelected(person.id)}
                        className={cn(
                            "min-h-11 cursor-pointer rounded-xl border px-3 text-sm font-medium transition-colors",
                            person.id === selected
                                ? "border-foreground bg-foreground text-background"
                                : "border-border text-muted-foreground",
                        )}
                    >
                        {content.projects.ask_as} {person.name}
                    </button>
                ))}
            </div>

            <div className="grid divide-border sm:grid-cols-2 sm:divide-x">
                {recording.people.map((person, index) => (
                    <PersonPanel
                        key={person.id}
                        person={person}
                        delay={0.2 + index * 0.35}
                        className={cn(person.id !== selected && "max-sm:hidden")}
                    />
                ))}
            </div>

            <figcaption className="border-t border-border px-5 py-3 text-xs leading-relaxed text-muted-foreground sm:px-6">
                {recording.note}
            </figcaption>
        </figure>
    );
}

function PersonPanel({ person, delay, className }: { person: RecordedPerson; delay: number; className?: string }) {
    const Icon = person.allowed ? Check : Lock;

    return (
        <motion.div
            data-reveal=""
            initial="hidden"
            whileInView="shown"
            viewport={{ once: true, margin: "0px 0px -80px 0px" }}
            variants={{ hidden: {}, shown: { transition: { delayChildren: delay, staggerChildren: STAGGER } } }}
            className={cn("flex flex-col gap-4 p-5 sm:p-6", className)}
        >
            <div className="flex items-center gap-3">
                <span
                    aria-hidden
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-sm font-semibold text-foreground"
                >
                    {person.name[0]}
                </span>
                <div className="flex flex-col leading-tight">
                    <span className="font-semibold text-foreground">{person.name}</span>
                    <span className="text-sm text-muted-foreground">{person.team}</span>
                </div>
            </div>

            <span className={cn("flex items-center gap-2 text-sm font-medium", person.allowed ? "text-signal" : "text-blocked")}>
                <Icon aria-hidden className="h-4 w-4" strokeWidth={2.5} />
                {person.verdict}
            </span>

            <ol className="flex flex-col gap-2">
                {person.withheld && (
                    <Row>
                        <div className="rounded-xl border border-dashed border-blocked/50 bg-blocked/[0.06] p-3.5">
                            <p className="font-medium text-foreground/70 line-through decoration-blocked/70 decoration-2">
                                {person.withheld}
                            </p>
                            <p className="mt-1 text-sm leading-snug text-foreground/70">{person.withheld_note}</p>
                        </div>
                    </Row>
                )}
                {person.passages.map((passage, index) => (
                    <Row key={passage.section}>
                        <Passage passage={passage} rank={index + 1} />
                    </Row>
                ))}
            </ol>

            {person.reply && (
                <motion.p
                    variants={{ hidden: { opacity: 0 }, shown: { opacity: 1 } }}
                    className="mt-auto border-l-2 border-blocked/60 pl-3.5 text-sm leading-relaxed text-foreground/85"
                >
                    “{person.reply}”
                </motion.p>
            )}
        </motion.div>
    );
}

function Row({ children }: { children: React.ReactNode }) {
    return (
        <motion.li variants={{ hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0 } }} transition={{ duration: 0.4 }}>
            {children}
        </motion.li>
    );
}

function Passage({ passage, rank }: { passage: RecordedPassage; rank: number }) {
    return (
        <div className="rounded-xl border border-border bg-background/60 p-3.5">
            <div className="flex items-start gap-2.5">
                <Cite n={rank} className="mt-0.5" />
                <div className="min-w-0 leading-snug">
                    <p className="font-medium text-foreground">{passage.title}</p>
                    <p className="text-sm text-muted-foreground">{passage.section}</p>
                </div>
            </div>
            {passage.table && (
                <dl className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
                    {passage.table.map(([level, target]) => (
                        <div key={level} className="flex justify-between text-sm tabular-nums">
                            <dt className="text-muted-foreground">{level}</dt>
                            <dd className="font-semibold text-foreground">{target}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}
