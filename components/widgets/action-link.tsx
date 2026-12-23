import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Pill link: solid for the main action, outlined for the rest. Off-site links open a new tab. */
export function ActionLink({
    href,
    variant = "outline",
    children,
}: {
    href: string;
    variant?: "solid" | "outline";
    children: ReactNode;
}) {
    const className = cn(
        "group inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors duration-200",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/60",
        variant === "solid"
            ? "bg-foreground text-background hover:bg-foreground/85"
            : "border border-foreground/20 text-foreground hover:border-foreground/50 hover:bg-foreground/[0.06]",
    );

    return /^https?:/.test(href) ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
            {children}
        </a>
    ) : (
        <Link href={href} className={className}>
            {children}
        </Link>
    );
}
