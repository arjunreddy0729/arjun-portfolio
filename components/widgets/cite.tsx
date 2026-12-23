import { cn } from "@/lib/utils";

/** The small round footnote number used across the site. */
export function Cite({ n, active = false, className }: { n: number; active?: boolean; className?: string }) {
    return (
        <span
            className={cn(
                "inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 font-mono text-xs font-semibold leading-none transition-colors duration-200",
                active ? "bg-foreground text-background" : "bg-foreground/12 text-foreground/80",
                className,
            )}
        >
            {n}
        </span>
    );
}
