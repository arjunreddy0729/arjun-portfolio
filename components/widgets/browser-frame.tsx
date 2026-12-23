import Image from "next/image";
import type { ProjectScreenshot } from "@/types/project";

/** A real screenshot of a project inside a simple browser window. */
export function BrowserFrame({
    screenshot,
    sizes = "(max-width: 1024px) 100vw, 58vw",
    priority = false,
}: {
    screenshot: ProjectScreenshot;
    sizes?: string;
    priority?: boolean;
}) {
    return (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_80px_-32px_rgba(0,0,0,0.6)]">
            <div className="flex items-center gap-4 border-b border-border px-4 py-3">
                <div aria-hidden className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-foreground/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-foreground/20" />
                    <span className="h-2.5 w-2.5 rounded-full bg-foreground/20" />
                </div>
                <span className="truncate font-mono text-xs text-muted-foreground">{screenshot.url}</span>
            </div>
            <Image
                src={screenshot.src}
                alt={screenshot.alt}
                width={screenshot.width}
                height={screenshot.height}
                sizes={sizes}
                priority={priority}
                className="h-auto w-full"
            />
        </div>
    );
}
