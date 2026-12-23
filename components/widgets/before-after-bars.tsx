import { cn } from "@/lib/utils";
import type { CaseStudyExperiment } from "@/types/project";

/** Two bars on one scale. The shipped option is lit; the other stays grey. */
export function BeforeAfterBars({ experiment }: { experiment: CaseStudyExperiment }) {
    const { chart_title, unit, bars } = experiment;
    const max = Math.max(...bars.map((bar) => bar.value));

    return (
        <figure className="flex flex-col gap-5">
            <figcaption className="text-sm font-medium text-foreground">{chart_title}</figcaption>
            <dl className="flex flex-col gap-5">
                {bars.map((bar, index) => (
                    <div key={bar.label} className="flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-4 text-sm">
                            <dt className="text-foreground">
                                {bar.label} <span className="text-muted-foreground">({bar.status.toLowerCase()})</span>
                            </dt>
                            <dd className="font-semibold tabular-nums text-foreground">
                                {bar.value.toLocaleString("en-US")} {unit}
                            </dd>
                        </div>
                        <div
                            aria-hidden
                            className={cn("h-5 min-w-1 rounded-r", index === 0 ? "bg-signal" : "bg-foreground/35")}
                            style={{ width: `${(bar.value / max) * 100}%` }}
                        />
                    </div>
                ))}
            </dl>
        </figure>
    );
}
