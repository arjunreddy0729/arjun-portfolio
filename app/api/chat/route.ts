import { NextResponse } from 'next/server';
import { SYSTEM_PROMPT, answerLocally } from '@/lib/portfolio-knowledge';

export const runtime = 'nodejs';

const MODEL = 'claude-sonnet-5';
const MAX_QUESTION_LENGTH = 600;
const MAX_HISTORY = 8;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_PER_WINDOW = 5;
const DAILY_MAX_PER_IP = 30;
const DAILY_MAX_AI_TOTAL = 300;
const DAY_MS = 24 * 60 * 60 * 1000;

type Bucket = { recent: number[]; dayStart: number; dayCount: number };

const buckets = new Map<string, Bucket>();
let globalDayStart = Date.now();
let globalDayCount = 0;

function clientIp(request: Request): string {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return request.headers.get('x-real-ip') ?? 'unknown';
}

function checkRateLimit(ip: string): { ok: boolean; retryAfter: number } {
    const now = Date.now();
    let bucket = buckets.get(ip);

    if (!bucket || now - bucket.dayStart > DAY_MS) {
        bucket = { recent: [], dayStart: now, dayCount: 0 };
        buckets.set(ip, bucket);
    }

    bucket.recent = bucket.recent.filter((t) => now - t < RATE_WINDOW_MS);

    if (bucket.dayCount >= DAILY_MAX_PER_IP) {
        return { ok: false, retryAfter: Math.ceil((bucket.dayStart + DAY_MS - now) / 1000) };
    }

    if (bucket.recent.length >= RATE_MAX_PER_WINDOW) {
        return { ok: false, retryAfter: Math.ceil((bucket.recent[0] + RATE_WINDOW_MS - now) / 1000) };
    }

    bucket.recent.push(now);
    bucket.dayCount += 1;

    if (buckets.size > 5000) {
        for (const [key, value] of buckets) {
            if (now - value.dayStart > DAY_MS) buckets.delete(key);
        }
    }

    return { ok: true, retryAfter: 0 };
}

function aiBudgetAvailable(): boolean {
    const now = Date.now();
    if (now - globalDayStart > DAY_MS) {
        globalDayStart = now;
        globalDayCount = 0;
    }
    if (globalDayCount >= DAILY_MAX_AI_TOTAL) return false;
    globalDayCount += 1;
    return true;
}

type ChatMessage = {
    role: 'user' | 'assistant';
    content: string;
};

function sanitize(messages: unknown): ChatMessage[] {
    if (!Array.isArray(messages)) return [];

    return messages
        .filter(
            (message): message is ChatMessage =>
                typeof message === 'object' &&
                message !== null &&
                (message as ChatMessage).role !== undefined &&
                typeof (message as ChatMessage).content === 'string',
        )
        .filter((message) => message.role === 'user' || message.role === 'assistant')
        .slice(-MAX_HISTORY)
        .map((message) => ({
            role: message.role,
            content: message.content.slice(0, MAX_QUESTION_LENGTH),
        }));
}

export async function POST(request: Request) {
    const limit = checkRateLimit(clientIp(request));

    if (!limit.ok) {
        return NextResponse.json(
            {
                reply: "You're asking a lot of questions! Give it a minute and try again, or reach out directly at arjunreddykadari89@gmail.com.",
                source: 'rate-limit',
            },
            { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
        );
    }

    let messages: ChatMessage[];

    try {
        const body = await request.json();
        messages = sanitize(body?.messages);
    } catch {
        return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const question = [...messages].reverse().find((message) => message.role === 'user')?.content.trim();

    if (!question) {
        return NextResponse.json({ error: 'No question provided.' }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey || !aiBudgetAvailable()) {
        return NextResponse.json({ reply: answerLocally(question), source: 'local' });
    }

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
                model: MODEL,
                max_tokens: 500,
                system: SYSTEM_PROMPT,
                messages,
            }),
        });

        if (!response.ok) {
            return NextResponse.json({ reply: answerLocally(question), source: 'local' });
        }

        const data = await response.json();
        const reply = (data?.content ?? [])
            .filter((block: { type: string }) => block.type === 'text')
            .map((block: { text: string }) => block.text)
            .join('\n')
            .trim();

        if (!reply) {
            return NextResponse.json({ reply: answerLocally(question), source: 'local' });
        }

        return NextResponse.json({ reply, source: 'ai' });
    } catch {
        return NextResponse.json({ reply: answerLocally(question), source: 'local' });
    }
}