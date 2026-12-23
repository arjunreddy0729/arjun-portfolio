"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { useLanguage } from "@/providers/language-provider";
import type { HeroMetric } from "@/types/project";

export default function Metrics() {
    const { content } = useLanguage();

    return (
        <div className="w-full border-b border-border bg-background">
            <div className="container mx-auto px-container">
                <div className="grid grid-cols-2 lg:grid-cols-4">
                    {content.hero.metrics.map((metric: HeroMetric) => (
                        <BlurReveal
                            key={metric.label}
                            className="border-border max-lg:odd:border-r max-lg:[&:nth-child(-n+2)]:border-b lg:not-last:border-r"
                        >
                            <Metric metric={metric} />
                        </BlurReveal>
                    ))}
                </div>
            </div>
        </div>
    );
}

function Metric({ metric }: { metric: HeroMetric }) {
    const body = (
        <>
            <p className="text-4xl font-bold leading-none tracking-tighter text-foreground xl:text-6xl">
                <Counter value={metric.value} />
                <span className="text-muted-foreground">{metric.suffix}</span>
            </p>
            <p className="flex-1 text-sm leading-snug text-muted-foreground xl:text-base">
                {metric.label}
                {metric.source && (
                    <ArrowUpRight
                        aria-label="See the proof"
                        className="ml-1 inline h-4 w-4 align-text-bottom transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    />
                )}
            </p>
        </>
    );
    const className = "flex h-full flex-col gap-3 px-4 py-8 sm:px-6 xl:px-8 xl:py-12";

    return metric.source ? (
        <a
            href={metric.source}
            target="_blank"
            rel="noopener noreferrer"
            className={`group transition-colors hover:bg-foreground/[0.04] ${className}`}
        >
            {body}
        </a>
    ) : (
        <div className={className}>{body}</div>
    );
}

/**
 * Counts up as the number scrolls into view. The real value is in the HTML and
 * stays there if the animation never runs, so nobody is ever shown a zero.
 */
function Counter({ value }: { value: string }) {
    const ref = useRef<HTMLSpanElement>(null);
    const isInView = useInView(ref, { once: true });
    const reducedMotion = useReducedMotion();
    const [display, setDisplay] = useState(value);

    useEffect(() => {
        const target = Number(value);
        if (!isInView || reducedMotion || !target) return;

        const decimals = value.split(".")[1]?.length ?? 0;
        const duration = 1100;
        let frame = 0;
        let start: number | null = null;

        const step = (now: number) => {
            start ??= now;
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplay(progress < 1 ? (target * eased).toFixed(decimals) : value);
            if (progress < 1) frame = requestAnimationFrame(step);
        };

        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [isInView, reducedMotion, value]);

    return <span ref={ref}>{display}</span>;
}
