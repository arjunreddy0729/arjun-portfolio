import { NextResponse } from 'next/server';
import { getContents } from '@/lib/loaders';

export const runtime = 'nodejs';

/** GitHub allows 60 anonymous requests an hour; one refresh an hour stays far under it. */
const REVALIDATE_SECONDS = 3600;

export type RepoStats = {
    language: string | null;
    lastCommit: string | null;
    commits: number | null;
};

const REPO_PATTERN = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/;

const headers: HeadersInit = {
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    // Optional: raises the limit to 5,000/hr. Works without it.
    ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function github(path: string) {
    return fetch(`https://api.github.com${path}`, { headers, next: { revalidate: REVALIDATE_SECONDS } });
}

/**
 * Total commits on the default branch. Asking for one commit per page makes
 * the last page number in the Link header equal to the commit count.
 */
function countFromLink(link: string | null): number | null {
    const match = link?.match(/[?&]page=(\d+)>;\s*rel="last"/);
    return match ? Number(match[1]) : null;
}

async function statsFor(owner: string, name: string): Promise<RepoStats | null> {
    const [repoRes, commitsRes] = await Promise.all([
        github(`/repos/${owner}/${name}`),
        github(`/repos/${owner}/${name}/commits?per_page=1`),
    ]);
    if (!repoRes.ok) return null;

    const repo = await repoRes.json();
    let lastCommit: string | null = repo.pushed_at ?? null;
    let commits: number | null = null;

    if (commitsRes.ok) {
        const latest = await commitsRes.json();
        lastCommit = latest?.[0]?.commit?.committer?.date ?? lastCommit;
        // No Link header means everything fit on one page: a single commit.
        commits = countFromLink(commitsRes.headers.get('link')) ?? (Array.isArray(latest) ? latest.length : null);
    }

    return { language: repo.language ?? null, lastCommit, commits };
}

/**
 * Live activity for the repos linked from the portfolio's own projects.
 * Takes no input, so it can't be used to proxy arbitrary GitHub requests.
 */
export async function GET() {
    const content = (await getContents('en')) as { projects: { items: { repo?: string }[] } };

    const entries = await Promise.all(
        content.projects.items.map(async (project) => {
            const match = project.repo?.match(REPO_PATTERN);
            if (!match) return null;
            try {
                const stats = await statsFor(match[1], match[2]);
                return stats ? ([project.repo!, stats] as const) : null;
            } catch {
                return null;
            }
        }),
    );

    return NextResponse.json(Object.fromEntries(entries.filter((entry) => entry !== null)), {
        headers: { 'cache-control': `public, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=86400` },
    });
}
