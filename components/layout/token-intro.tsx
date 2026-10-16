"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, AnimatePresence } from "framer-motion";
import { PRELOADER_DONE_EVENT } from "@/components/layout/preloader";
import { useLenis } from "@/providers/smooth-scroll-provider";

/** Seen once per browser session; later page loads skip the intro. */
export const SEEN_KEY = "token-intro-seen";

/**
 * Runs at the top of <body>, before first paint. Returning visitors get a class that
 * hides the intro in CSS, so they never see a flash of it, even in a
 * background tab where animation frames are paused.
 */
export const INTRO_SEEN_SCRIPT = `try{if(sessionStorage.getItem("${SEEN_KEY}")==="1")document.documentElement.classList.add("intro-seen")}catch(e){}`;

const PROMPT = "who is arjun reddy?";

/** The answer as a model would tokenize it, one line per headline line. */
const TOKENS: string[][] = [
    ["AR", "JUN", " RED", "DY"],
    ["AI", " ENGINE", "ER"],
];
const TOKEN_COUNT = TOKENS.flat().length;

const TYPE_MS = 32;
const TOKEN_MS = 120;
/**
 * Hard ceiling on the whole intro. Animation frames pause in background
 * tabs, which would stall the landing; timers still fire, so this always
 * gets the visitor onto the page.
 */
const MAX_INTRO_MS = 7000;

type Phase = "typing" | "streaming" | "landing" | "done";

function announceReveal() {
    // Same signal the old preloader sent, so the hyperspace field drops out
    // of warp as the answer lands in the headline.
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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function markSeen() {
    try {
        sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
}

/**
 * An LLM-style entrance: a prompt types itself, the answer streams in token
 * by token with the token boundaries showing, then the answer flies into
 * place as the hero headline.
 *
 * Plays on its own in about three seconds; any key, click, or scroll skips
 * it. Returning visitors in the same session and reduced-motion users skip
 * it entirely, and the page underneath is fully rendered HTML throughout.
 */
export function TokenIntro() {
    const lenis = useLenis();
    const [phase, setPhase] = useState<Phase>("typing");
    const [typed, setTyped] = useState(0);
    const [streamed, setStreamed] = useState(0);
    const answerRef = useRef<HTMLDivElement>(null);
    const skipped = useRef(false);

    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const scale = useMotionValue(1);

    const unlock = useCallback(() => {
        // The answer has landed; show the real headline in its place.
        document.documentElement.classList.remove("intro-playing");
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
        lenis?.start();
    }, [lenis]);

    /** Jump straight to the page. */
    const skip = useCallback(() => {
        if (skipped.current) return;
        skipped.current = true;
        markSeen();
        announceReveal();
        unlock();
        setPhase("done");
    }, [unlock]);

    // Fly the streamed answer onto the real headline, then get out of the way.
    const land = useCallback(async () => {
        const answer = answerRef.current;
        const headline = document.querySelector("#home h1");
        if (skipped.current) return;
        setPhase("landing");
        announceReveal();

        if (answer && headline) {
            const from = answer.getBoundingClientRect();
            const to = headline.getBoundingClientRect();
            const ease = [0.76, 0, 0.24, 1] as const;
            await Promise.all([
                animate(x, to.left - from.left, { duration: 0.85, ease }),
                animate(y, to.top - from.top, { duration: 0.85, ease }),
                animate(scale, to.width / from.width, { duration: 0.85, ease }),
            ]);
        }
        if (skipped.current) return;
        skipped.current = true;
        markSeen();
        unlock();
        setPhase("done");
    }, [scale, unlock, x, y]);

    // The sequence itself.
    useEffect(() => {
        if (seenThisSession()) {
            // Deferred so the state change isn't made synchronously in the effect.
            // A timer, not a frame, because frames are paused in background tabs.
            const id = window.setTimeout(skip, 0);
            return () => window.clearTimeout(id);
        }
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const id = window.setTimeout(skip, 0);
            return () => window.clearTimeout(id);
        }

        // Marked at the start, so reloading mid-intro doesn't replay it.
        markSeen();
        const safety = window.setTimeout(skip, MAX_INTRO_MS);

        window.scrollTo(0, 0);
        // Hides the real headline so it doesn't double up with the answer in flight.
        document.documentElement.classList.add("intro-playing");
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
        lenis?.stop();

        let cancelled = false;
        (async () => {
            await wait(350);
            for (let i = 1; i <= PROMPT.length && !cancelled && !skipped.current; i++) {
                setTyped(i);
                await wait(TYPE_MS);
            }
            await wait(260);
            if (cancelled || skipped.current) return;
            setPhase("streaming");
            for (let i = 1; i <= TOKEN_COUNT && !cancelled && !skipped.current; i++) {
                setStreamed(i);
                await wait(TOKEN_MS);
            }
            await wait(450);
            if (!cancelled) await land();
        })();

        return () => {
            cancelled = true;
            window.clearTimeout(safety);
            document.documentElement.classList.remove("intro-playing");
        };
    }, [land, lenis, skip]);

    // Any key, click, or scroll skips. Scrolling is swallowed while the intro
    // plays, since smooth scrolling would otherwise move the page underneath.
    useEffect(() => {
        if (phase === "done" || phase === "landing") return;
        const onSkip = (event: Event) => {
            event.preventDefault();
            event.stopPropagation();
            skip();
        };
        const options = { passive: false, capture: true } as const;
        window.addEventListener("keydown", onSkip, options);
        window.addEventListener("pointerdown", onSkip, options);
        window.addEventListener("wheel", onSkip, options);
        window.addEventListener("touchmove", onSkip, options);
        return () => {
            window.removeEventListener("keydown", onSkip, options);
            window.removeEventListener("pointerdown", onSkip, options);
            window.removeEventListener("wheel", onSkip, options);
            window.removeEventListener("touchmove", onSkip, options);
        };
    }, [phase, skip]);

    let tokenIndex = 0;

    return (
        <AnimatePresence>
            {phase !== "done" && (
                <motion.div
                    key="token-intro"
                    aria-hidden="true"
                    // Only catches clicks while the prompt and answer play. Once it is
                    // landing or fading out, clicks pass through to the page.
                    className={`token-intro fixed inset-0 z-[200] ${phase === "typing" || phase === "streaming" ? "pointer-events-auto" : "pointer-events-none"}`}
                    exit={{ opacity: 0, transition: { duration: 0.25 } }}
                >
                    <motion.div
                        className="absolute inset-0 bg-[#050505]"
                        animate={{ opacity: phase === "landing" ? 0 : 1 }}
                        transition={{ duration: 0.7, ease: "easeInOut" }}
                    />

                    <div className="absolute inset-0 flex flex-col items-start justify-center px-container md:px-16">
                        {/* The prompt. */}
                        <motion.div
                            className="mb-8 flex items-center gap-3 font-mono text-sm md:text-base text-white/60"
                            animate={{ opacity: phase === "landing" ? 0 : 1 }}
                            transition={{ duration: 0.3 }}
                        >
                            <span className="text-white/30">&gt;</span>
                            <span>{PROMPT.slice(0, typed)}</span>
                            {phase === "typing" && <span className="inline-block h-4 w-2 bg-white/70 animate-pulse" />}
                        </motion.div>

                        {/* The answer, styled like the headline it becomes. */}
                        <motion.div
                            ref={answerRef}
                            style={{ x, y, scale, transformOrigin: "0 0" }}
                            className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.85] uppercase whitespace-nowrap"
                        >
                            {TOKENS.map((line, lineIndex) => (
                                <div key={lineIndex} className={lineIndex === 0 ? "text-white" : "text-white/80"}>
                                    {line.map((token) => {
                                        const index = ++tokenIndex;
                                        const visible = index <= streamed;
                                        return (
                                            <motion.span
                                                key={index}
                                                className="relative inline-block whitespace-pre"
                                                initial={{ opacity: 0, filter: "blur(6px)" }}
                                                animate={visible ? { opacity: 1, filter: "blur(0px)" } : { opacity: 0, filter: "blur(6px)" }}
                                                transition={{ duration: 0.25 }}
                                            >
                                                {token}
                                                {/* Token boundary: shows how a model splits the name, then fades. */}
                                                <motion.span
                                                    className="pointer-events-none absolute inset-y-[-6%] inset-x-[-2%] rounded-[3px] border border-white/40 bg-white/[0.04]"
                                                    initial={{ opacity: 0 }}
                                                    animate={
                                                        visible && phase === "streaming"
                                                            ? { opacity: [0, 1, 0.35] }
                                                            : { opacity: 0 }
                                                    }
                                                    transition={{ duration: 0.6 }}
                                                />
                                            </motion.span>
                                        );
                                    })}
                                </div>
                            ))}
                        </motion.div>

                        <motion.span
                            className="mt-10 font-mono text-[10px] uppercase tracking-[0.3em] text-white/25"
                            animate={{ opacity: phase === "landing" ? 0 : 1 }}
                        >
                            Press any key to skip
                        </motion.span>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
