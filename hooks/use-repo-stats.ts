"use client";

import { useEffect, useState } from "react";
import type { RepoStats } from "@/app/api/github/route";

export type { RepoStats };

// One request per page load, shared by every project card.
let pending: Promise<Record<string, RepoStats>> | null = null;

function loadAll() {
    pending ??= fetch("/api/github")
        .then((res) => (res.ok ? res.json() : {}))
        .catch(() => ({}));
    return pending;
}

/** Live GitHub activity for a repo URL, or null until loaded / if unavailable. */
export function useRepoStats(repo: string | undefined): RepoStats | null {
    const [stats, setStats] = useState<RepoStats | null>(null);

    useEffect(() => {
        if (!repo) return;
        let active = true;
        loadAll().then((all) => {
            if (active) setStats(all[repo] ?? null);
        });
        return () => {
            active = false;
        };
    }, [repo]);

    return stats;
}

const DAY = 86_400_000;
const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "today", "3 days ago", "2 months ago". */
export function timeAgo(iso: string, now = Date.now()): string {
    const days = Math.round((new Date(iso).getTime() - now) / DAY);
    if (days > -1) return "today";
    if (days > -30) return formatter.format(days, "day");
    if (days > -365) return formatter.format(Math.round(days / 30), "month");
    return formatter.format(Math.round(days / 365), "year");
}

/** Committed to in the last 30 days. */
export const isActive = (iso: string | null) => !!iso && Date.now() - new Date(iso).getTime() < 30 * DAY;
