"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { PRELOADER_DONE_EVENT } from "@/components/layout/preloader";
import { cn } from "@/lib/utils";

/** Seen once per browser session; later page loads skip the intro. */
const SEEN_KEY = "token-intro-seen";

/**
 * Runs at the top of <body>, before first paint. It hides the intro from
 * returning visitors and from anyone following a link to a section, and it
 * makes the two buttons work while the rest of the JavaScript is still on its
 * way, which on a slow phone takes seconds.
 */
export const INTRO_SCRIPT = `(function(){
var root=document.documentElement;
try{if(location.hash.length>1||sessionStorage.getItem("${SEEN_KEY}")==="1")root.classList.add("intro-seen")}catch(e){}
document.addEventListener("click",function(e){
var button=e.target.closest("[data-enter]");
if(!button||root.dataset.introReady)return;
root.classList.add("intro-seen");
try{sessionStorage.setItem("${SEEN_KEY}","1")}catch(e){}
if(button.dataset.enter==="journey")document.getElementById("experience").scrollIntoView();
});
})()`;

const PROMPT = "who is arjun reddy?";

/**
 * The answer, tokenized roughly the way a model would split it. Numbers are
 * citation markers pointing at SOURCES.
 */
const ANSWER: (string | number)[] = [
    "An", " AI", " engineer", 1, " who", " builds", " systems", " that", " cite", " their", " sources", 2, ",",
    " say", " \u201cI", " don", "\u2019t", " know\u201d", " when", " the", " evidence", " isn", "\u2019t", " there", 2, ",",
    " and", " work", " on", " live", ",", " messy", ",", " real", "-world", " data", 3, ".",
];

/** The tokens of each word, so a line never starts with a citation or a comma. */
const WORDS = ANSWER.reduce<number[][]>((words, token, index) => {
    if (index === 0 || String(token).startsWith(" ")) words.push([]);
    words[words.length - 1].push(index);
    return words;
}, []);

const SOURCES = [
    "M.S. Computer Science \u00b7 Stevens Institute of Technology",
    "EnterpriseIQ \u00b7 permission-aware RAG platform",
    "JOOLA \u00b7 AI shopping assistant on live Shopify data",
];

/** The playback, in ms from first paint. It runs in CSS, so it never waits for JavaScript. */
const CHAR_MS = 22;
const TOKEN_MS = 28;
const ANSWER_AT = 200 + PROMPT.length * CHAR_MS;
const SOURCES_AT = ANSWER_AT + ANSWER.length * TOKEN_MS + 100;

/** Exit fade; a timer ends it, so it also completes in background tabs. */
const LEAVE_MS = 600;

type Phase = "open" | "leaving" | "done";
type Destination = "profile" | "journey";

function announceReveal() {
    // Same signal the old preloader sent, so the hyperspace field drops out
    // of warp as the site appears.
    document.documentElement.dataset.preloaded = "true";
    window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
}

function markSeen() {
    try {
        sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
}

function setScrollLock(locked: boolean) {
    const value = locked ? "hidden" : "";
    document.body.style.overflow = value;
    document.documentElement.style.overflow = value;
}

const isHomePage = (pathname: string) => /^\/[a-z]{2}\/?$/.test(pathname);

/**
 * An LLM-style entrance: a prompt types itself, and the answer streams in
 * token by token with citations, the way a grounded RAG system answers.
 *
 * Both ways out are on screen and working from the first paint, so nobody has
 * to wait for the animation. It plays once per session, only on the home page,
 * and the page underneath is fully rendered HTML throughout.
 */
export function TokenIntro() {
    const [phase, setPhase] = useState<Phase>(isHomePage(usePathname()) ? "open" : "done");
    /** Set when the visitor skips ahead to the finished answer. */
    const [finished, setFinished] = useState(false);
    /** Citation the visitor is pointing at; lights up its source line. */
    const [activeSource, setActiveSource] = useState<number | null>(null);

    const leave = useCallback((destination: Destination) => {
        setPhase("leaving");
        announceReveal();
        setScrollLock(false);
        window.setTimeout(() => {
            setPhase("done");
            if (destination === "journey") {
                document.getElementById("experience")?.scrollIntoView({ behavior: "smooth" });
            }
        }, LEAVE_MS);
    }, []);

    // Once per page load. Which page was loaded doesn't change later: this
    // component stays mounted while the visitor moves around.
    useEffect(() => {
        const root = document.documentElement;
        // From here on React handles the buttons, not INTRO_SCRIPT.
        root.dataset.introReady = "true";

        const skip =
            !isHomePage(window.location.pathname) ||
            root.classList.contains("intro-seen") ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (skip) {
            // A timer rather than a synchronous update inside the effect.
            const id = window.setTimeout(() => {
                announceReveal();
                setPhase("done");
            }, 0);
            return () => window.clearTimeout(id);
        }

        // Marked at the start, so reloading mid-intro doesn't replay it.
        markSeen();
        window.scrollTo(0, 0);
        setScrollLock(true);
        return () => setScrollLock(false);
    }, []);

    // Enter goes in, any other key finishes the answer, and scrolling counts
    // as wanting the page. Smooth scrolling ignores the CSS overflow lock, so
    // wheel and touch are swallowed while the intro is up.
    useEffect(() => {
        if (phase !== "open") return;
        const options = { passive: false, capture: true } as const;

        const onKey = (event: KeyboardEvent) => {
            const onButton = document.activeElement?.tagName === "BUTTON";
            if (event.key === "Tab" || (onButton && (event.key === "Enter" || event.key === " "))) return;
            // Leave browser shortcuts such as reload alone.
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            event.preventDefault();
            if (event.key === "Enter" || event.key === "Escape") leave("profile");
            else setFinished(true);
        };
        const onScroll = (event: Event) => {
            event.preventDefault();
            event.stopPropagation();
            leave("profile");
        };

        window.addEventListener("keydown", onKey, options);
        window.addEventListener("wheel", onScroll, options);
        window.addEventListener("touchmove", onScroll, options);
        return () => {
            window.removeEventListener("keydown", onKey, options);
            window.removeEventListener("wheel", onScroll, options);
            window.removeEventListener("touchmove", onScroll, options);
        };
    }, [phase, leave]);

    if (phase === "done") return null;
    const leaving = phase === "leaving";

    const renderToken = (index: number) => {
        const token = ANSWER[index];
        return (
            <span key={index} className="intro-token" style={{ animationDelay: `${ANSWER_AT + index * TOKEN_MS}ms` }}>
                {typeof token === "string" ? (
                    token.trimStart()
                ) : (
                    <span
                        onMouseEnter={() => setActiveSource(token)}
                        onMouseLeave={() => setActiveSource(null)}
                        className={cn(
                            "ml-[0.12em] mr-[0.06em] inline-flex align-[0.9em] md:align-[1.5em] max-lg:short:align-[0.9em] h-[1.25em] min-w-[1.25em] cursor-help items-center justify-center rounded-full px-[0.3em] font-mono text-[max(0.36em,0.7rem)] font-semibold leading-none transition-colors duration-200",
                            activeSource === token ? "bg-white text-black" : "bg-white/15 text-white/85",
                        )}
                    >
                        {token}
                    </span>
                )}
            </span>
        );
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Introduction"
            className={cn(
                "token-intro dark fixed inset-0 z-[200] bg-[#050505] transition-opacity ease-in-out",
                finished && "is-finished",
                // Clicks pass through as soon as the visitor has chosen.
                leaving && "pointer-events-none opacity-0",
            )}
            style={{ transitionDuration: `${LEAVE_MS}ms` }}
            onClick={() => setFinished(true)}
        >
            <div
                className={cn(
                    "relative flex h-full w-full flex-col justify-center px-container transition-[translate,filter] ease-in-out md:px-16",
                    leaving && "-translate-y-10 blur-sm",
                )}
                style={{ transitionDuration: `${LEAVE_MS}ms` }}
            >
                <div className="max-w-4xl">
                    {/* The prompt. */}
                    <p className="mb-8 short:mb-3 flex h-6 items-center font-mono text-sm text-white/70 md:text-base">
                        <span aria-hidden className="mr-3 text-white/40">&gt;</span>
                        <span
                            className="intro-prompt"
                            style={{
                                width: `${PROMPT.length}ch`,
                                animationDuration: `${PROMPT.length * CHAR_MS}ms`,
                                animationTimingFunction: `steps(${PROMPT.length})`,
                            }}
                        >
                            {PROMPT}
                        </span>
                        <span aria-hidden className="intro-cursor ml-1 h-4 w-2 bg-white/70" style={{ animationDelay: `${ANSWER_AT}ms` }} />
                    </p>

                    <p className="sr-only">{ANSWER.filter((token) => typeof token === "string").join("")}</p>

                    {/* The answer, streamed token by token. */}
                    <p aria-hidden className="text-2xl sm:text-3xl md:text-[2.6rem] max-lg:short:text-2xl font-semibold leading-[1.25] tracking-tight text-white">
                        {WORDS.map((word, i) => (
                            <Fragment key={word[0]}>
                                {i > 0 && " "}
                                <span className="whitespace-nowrap">{word.map(renderToken)}</span>
                            </Fragment>
                        ))}
                    </p>

                    {/* Sources, like a RAG system's citations. */}
                    <ol className="mt-8 short:mt-4 flex flex-col gap-2 short:gap-1 text-sm text-white/65">
                        {SOURCES.map((source, index) => (
                            <li
                                key={source}
                                className={cn(
                                    "intro-token flex items-start gap-3 transition-colors duration-200",
                                    activeSource === index + 1 && "text-white",
                                )}
                                style={{ animationDelay: `${SOURCES_AT + index * 60}ms` }}
                            >
                                <span
                                    className={cn(
                                        "mt-px inline-flex h-[1.125rem] min-w-[1.125rem] shrink-0 items-center justify-center rounded-full px-1 font-mono text-xs font-semibold leading-none transition-colors duration-200",
                                        activeSource === index + 1 ? "bg-white text-black" : "bg-white/15 text-white/85",
                                    )}
                                >
                                    {index + 1}
                                </span>
                                {source}
                            </li>
                        ))}
                    </ol>

                    {/* The way in. data-enter is what INTRO_SCRIPT looks for. */}
                    <div className="mt-10 short:mt-5 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            data-enter="profile"
                            onClick={() => leave("profile")}
                            className="group flex h-12 cursor-pointer items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
                        >
                            View his profile
                            <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                        </button>
                        <button
                            type="button"
                            data-enter="journey"
                            onClick={() => leave("journey")}
                            className="flex h-12 cursor-pointer items-center rounded-full border border-white/25 px-6 text-sm font-medium text-white/85 transition-colors hover:border-white/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
                        >
                            Follow his journey
                        </button>
                    </div>
                </div>

                {/* Keyboard hint; phones have no Enter key to press. */}
                <span className="absolute bottom-10 left-1/2 hidden -translate-x-1/2 whitespace-nowrap font-mono text-xs text-white/55 md:block short:hidden">
                    Press Enter to continue
                </span>
            </div>
        </div>
    );
}
