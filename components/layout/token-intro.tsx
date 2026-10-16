"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { PRELOADER_DONE_EVENT } from "@/components/layout/preloader";
import { useLenis } from "@/providers/smooth-scroll-provider";

/** Seen once per browser session; later page loads skip the intro. */
export const SEEN_KEY = "token-intro-seen";

/**
 * Runs at the top of <body>, before first paint. Returning visitors get a
 * class that hides the intro in CSS, so they never see a flash of it.
 */
export const INTRO_SEEN_SCRIPT = `try{if(sessionStorage.getItem("${SEEN_KEY}")==="1")document.documentElement.classList.add("intro-seen")}catch(e){}`;

const PROMPT = "who is arjun reddy?";

/**
 * The answer, tokenized roughly the way a model would split it. Strings in
 * square brackets render as citation markers pointing at SOURCES.
 */
const ANSWER: string[] = [
    "An", " AI", " engineer", "[1]", " who", " builds", " systems", " that", " cite", " their", " sources", "[2]", ",",
    " say", " “I", " don", "’t", " know”", " when", " the", " evidence", " isn", "’t", " there", "[2]", ",",
    " and", " work", " on", " live", ",", " messy", ",", " real", "-world", " data", "[3]", ".",
];

const SOURCES = [
    "M.S. Computer Science · Stevens Institute of Technology",
    "EnterpriseIQ · permission-aware RAG platform",
    "JOOLA · AI shopping assistant on live Shopify data",
];

const TYPE_MS = 34;
const TOKEN_MS = 52;
/** Exit animation length; a timer ends it, so it also completes in background tabs. */
const LEAVE_MS = 700;

type Phase = "typing" | "streaming" | "ready" | "leaving" | "done";
type Destination = "profile" | "journey";

function announceReveal() {
    // Same signal the old preloader sent, so the hyperspace field drops out
    // of warp as the site appears.
    document.documentElement.dataset.preloaded = "true";
    window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
}

function seenThisSession() {
    try {
        return sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
        return false;
    }
}

function markSeen() {
    try {
        sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isCitation = (token: string) => /^\[\d\]$/.test(token);

/**
 * An LLM-style entrance: a prompt types itself, and the answer streams in
 * token by token with citations, the way a grounded RAG system answers.
 * The visitor then chooses where to go: the profile, or straight to the
 * journey timeline.
 *
 * Any key or click during playback fast-forwards to the finished answer.
 * Returning visitors in the same session and reduced-motion users skip it,
 * and the page underneath is fully rendered HTML throughout.
 */
export function TokenIntro() {
    const lenis = useLenis();
    const [phase, setPhase] = useState<Phase>("typing");
    const [typed, setTyped] = useState(0);
    const [streamed, setStreamed] = useState(0);
    /** Citation the visitor is pointing at; lights up its source line. */
    const [activeSource, setActiveSource] = useState<number | null>(null);

    const unlock = useCallback(() => {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
        lenis?.start();
    }, [lenis]);

    /** Skip the playback and show the finished answer with its buttons. */
    const fastForward = useCallback(() => {
        setTyped(PROMPT.length);
        setStreamed(ANSWER.length);
        setPhase((current) => (current === "typing" || current === "streaming" ? "ready" : current));
    }, []);

    const leave = useCallback(
        (destination: Destination) => {
            if (phase === "leaving" || phase === "done") return;
            setPhase("leaving");
            announceReveal();
            unlock();
            window.setTimeout(() => {
                setPhase("done");
                if (destination !== "journey") return;
                const target = document.getElementById("roadmap");
                if (!target) return;
                if (lenis) lenis.scrollTo(target, { offset: -80, duration: 2.2 });
                else target.scrollIntoView({ behavior: "smooth" });
            }, LEAVE_MS);
        },
        [phase, lenis, unlock],
    );

    // The playback.
    useEffect(() => {
        const skipEntirely =
            seenThisSession() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (skipEntirely) {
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
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
        lenis?.stop();

        let cancelled = false;
        (async () => {
            await wait(350);
            for (let i = 1; i <= PROMPT.length; i++) {
                if (cancelled) return;
                setTyped((current) => Math.max(current, i));
                await wait(TYPE_MS);
            }
            await wait(280);
            if (cancelled) return;
            setPhase((current) => (current === "typing" ? "streaming" : current));
            for (let i = 1; i <= ANSWER.length; i++) {
                if (cancelled) return;
                setStreamed((current) => Math.max(current, i));
                await wait(TOKEN_MS);
            }
            await wait(250);
            if (!cancelled) setPhase((current) => (current === "streaming" ? "ready" : current));
        })();

        return () => {
            cancelled = true;
        };
    }, [lenis]);

    // Keys fast-forward while playing; Enter continues once the answer is in.
    // Scrolling counts as wanting the page. Smooth scrolling ignores the CSS
    // overflow lock, so wheel and touch are swallowed while the intro is up.
    useEffect(() => {
        if (phase === "leaving" || phase === "done") return;
        const options = { passive: false, capture: true } as const;

        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Tab") return;
            if (phase === "ready") {
                if (event.key === "Escape") {
                    event.preventDefault();
                    leave("profile");
                }
                // Enter and Space reach the focused button as usual.
                return;
            }
            event.preventDefault();
            fastForward();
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
    }, [phase, fastForward, leave]);

    const playing = phase === "typing" || phase === "streaming";
    const answered = phase === "ready" || phase === "leaving";

    return (
        <AnimatePresence>
            {phase !== "done" && (
                <motion.div
                    key="token-intro"
                    role="dialog"
                    aria-label="Introduction"
                    // Clicks pass through as soon as the visitor has chosen.
                    className={`token-intro fixed inset-0 z-[200] ${phase === "leaving" ? "pointer-events-none" : "pointer-events-auto"}`}
                    onClick={playing ? fastForward : undefined}
                    initial={false}
                    animate={{ opacity: phase === "leaving" ? 0 : 1 }}
                    transition={{ duration: LEAVE_MS / 1000, ease: [0.65, 0, 0.35, 1] }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                >
                    <div className="absolute inset-0 bg-[#050505]" />

                    <motion.div
                        className="relative flex h-full w-full flex-col justify-center px-container md:px-16"
                        initial={false}
                        animate={phase === "leaving" ? { y: -40, filter: "blur(8px)" } : { y: 0, filter: "blur(0px)" }}
                        transition={{ duration: LEAVE_MS / 1000, ease: [0.65, 0, 0.35, 1] }}
                    >
                        <div className="max-w-4xl">
                            {/* The prompt. */}
                            <div className="mb-8 flex items-center gap-3 font-mono text-sm md:text-base text-white/60">
                                <span className="text-white/30">&gt;</span>
                                <span>{PROMPT.slice(0, typed)}</span>
                                {phase === "typing" && <span className="inline-block h-4 w-2 bg-white/70 animate-pulse" />}
                            </div>

                            {/* Model label. */}
                            <motion.div
                                className="mb-4 flex items-center gap-2 font-mono text-[10px] md:text-[11px] uppercase tracking-[0.3em] text-white/35"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: phase === "typing" ? 0 : 1 }}
                            >
                                <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
                                Answer · grounded in {SOURCES.length} sources
                            </motion.div>

                            {/* The answer, streamed token by token. */}
                            <p className="text-2xl sm:text-3xl md:text-[2.6rem] font-semibold leading-[1.25] tracking-tight text-white">
                                {ANSWER.map((token, index) => {
                                    const visible = index < streamed;
                                    const cursorHere = phase === "streaming" && index === streamed - 1;
                                    if (isCitation(token)) {
                                        return (
                                            <Fragment key={index}>
                                                <motion.button
                                                    type="button"
                                                    tabIndex={-1}
                                                    aria-label={`Source ${token.slice(1, -1)}`}
                                                    onMouseEnter={() => setActiveSource(Number(token.slice(1, -1)))}
                                                    onMouseLeave={() => setActiveSource(null)}
                                                    onClick={(event) => event.stopPropagation()}
                                                    // Raised like a footnote. The badge text is 0.36em, so 1.5em here is
                                                    // about half a line of the answer.
                                                    style={{ verticalAlign: "1.5em" }}
                                                    className={`ml-[0.12em] mr-[0.06em] inline-flex h-[1.05em] min-w-[1.05em] cursor-help items-center justify-center rounded-full px-[0.3em] align-baseline font-mono text-[0.36em] font-semibold leading-none transition-colors duration-200 ${activeSource === Number(token.slice(1, -1)) ? "bg-white text-black" : "bg-white/15 text-white/80 hover:bg-white/30"}`}
                                                    initial={{ opacity: 0, scale: 0.6 }}
                                                    animate={visible ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    {token.slice(1, -1)}
                                                </motion.button>
                                                {cursorHere && <StreamCursor />}
                                            </Fragment>
                                        );
                                    }
                                    return (
                                        <Fragment key={index}>
                                            <motion.span
                                                className="whitespace-pre-wrap"
                                                initial={{ opacity: 0, filter: "blur(4px)" }}
                                                animate={visible ? { opacity: 1, filter: "blur(0px)" } : { opacity: 0, filter: "blur(4px)" }}
                                                transition={{ duration: 0.22 }}
                                            >
                                                {token}
                                            </motion.span>
                                            {cursorHere && <StreamCursor />}
                                        </Fragment>
                                    );
                                })}
                            </p>

                            {/* Sources, like a RAG system's citations. */}
                            <motion.ol
                                className="mt-8 flex flex-col gap-1.5 font-mono text-[11px] md:text-xs text-white/45"
                                initial="hidden"
                                animate={answered ? "shown" : "hidden"}
                                variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.08 } } }}
                            >
                                {SOURCES.map((source, i) => (
                                    <motion.li
                                        key={source}
                                        className={`flex items-center gap-3 transition-colors duration-200 ${activeSource === i + 1 ? "text-white" : ""}`}
                                        variants={{ hidden: { opacity: 0, x: -6 }, shown: { opacity: 1, x: 0 } }}
                                    >
                                        <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none transition-colors duration-200 ${activeSource === i + 1 ? "bg-white text-black" : "bg-white/15 text-white/80"}`}>
                                            {i + 1}
                                        </span>
                                        {source}
                                    </motion.li>
                                ))}
                            </motion.ol>

                            {/* The choice. */}
                            <motion.div
                                className="mt-10 flex flex-wrap items-center gap-3"
                                initial={{ opacity: 0, y: 8 }}
                                animate={answered ? { opacity: 1, y: 0, transition: { delay: 0.3, duration: 0.5 } } : { opacity: 0, y: 8 }}
                            >
                                {answered && (
                                    <>
                                        <button
                                            type="button"
                                            autoFocus
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                leave("profile");
                                            }}
                                            className="group flex h-12 cursor-pointer items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition-transform duration-300 hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
                                        >
                                            View his profile
                                            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                leave("journey");
                                            }}
                                            className="flex h-12 cursor-pointer items-center rounded-full border border-white/20 px-6 text-sm font-medium text-white/80 transition-colors duration-300 hover:border-white/50 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
                                        >
                                            Follow his journey
                                        </button>
                                    </>
                                )}
                            </motion.div>
                        </div>

                        <span className="absolute bottom-10 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.3em] text-white/25">
                            {playing ? "Click or press any key to skip ahead" : "Press enter to continue"}
                        </span>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

/** Block cursor riding the end of the stream. */
function StreamCursor() {
    return <span className="ml-1 inline-block h-[0.8em] w-[0.42em] translate-y-[0.1em] bg-white/70 animate-pulse" />;
}
