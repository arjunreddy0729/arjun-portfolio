"use client";

import { useRepoStats, timeAgo, isActive } from "@/hooks/use-repo-stats";
import { useLanguage } from "@/providers/language-provider";

/**
 * Live commit count from GitHub, hidden until it loads. The date only shows
 * while the repo is active; "last commit 5 months ago" helps nobody.
 */
export function RepoActivity({ repo }: { repo: string }) {
    const { content } = useLanguage();
    const stats = useRepoStats(repo);

    // Keeps its line while loading so the buttons below don't jump.
    return (
        <p className="flex min-h-5 items-center gap-2 text-sm text-muted-foreground">
            {stats?.commits && (
                <>
                    {isActive(stats.lastCommit) && (
                        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-signal" />
                    )}
                    <span>
                        {stats.commits} {content.projects.commits}
                        {isActive(stats.lastCommit) && `, last one ${timeAgo(stats.lastCommit!)}`}
                    </span>
                </>
            )}
        </p>
    );
}
