"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import dynamic from "next/dynamic";
import {
    animate,
    motion,
    useInView,
    useMotionValue,
    useMotionValueEvent,
    useReducedMotion,
    useTransform,
    type AnimationPlaybackControls,
} from "framer-motion";
import { Play, Radio, Sunrise, Sunset } from "lucide-react";
import { useWeather } from "@/hooks/use-weather";
import { clockTime, minutesIntoDay, startOfDay } from "@/lib/new-york-time";
import { crossing, sunAt } from "@/lib/sky";
import { cn } from "@/lib/utils";
import { weatherAt } from "@/lib/weather";
import { useLanguage } from "@/providers/language-provider";
import styles from "./live-skyline.module.css";

// At the very end of the page, so it only loads for people who get close.
const Skyline = dynamic(() => import("@/components/effects/skyline"), { ssr: false });

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** How long a whole day takes to play back. */
const PLAYBACK_SECONDS = 9;

const PIER = { latitude: 40.716, longitude: -74.0313 };

type Mode = "live" | "playing" | "browsing";
type Source = { what: string; link: string; href: string };

/** The last 24 hours, slower around sunrise and sunset because that's the part worth watching, and to land softly on now. */
function lastDay(now: number) {
    const steps = 144;
    const moments = Array.from({ length: steps + 1 }, (_, i) => now - DAY + (i / steps) * DAY);
    const share = [0];
    for (const time of moments.slice(1)) {
        const twilight = Math.exp(-((sunAt(time, PIER).altitude / 8) ** 2));
        const landing = Math.exp(-(((now - time) / (80 * MINUTE)) ** 2));
        share.push(share[share.length - 1] + 1 + 4 * twilight + 4 * landing);
    }
    return { moments, times: share.map((value) => value / share[steps]) };
}

/**
 * Lower Manhattan as it looks from Jersey City at this minute. Dragging the
 * slider moves through today: the weather that was, and the weather to come.
 */
export function LiveSkyline({ children }: { children?: ReactNode }) {
    const { content } = useLanguage();
    const text = content.skyline;
    const reducedMotion = useReducedMotion();

    const frameRef = useRef<HTMLDivElement>(null);
    const waterRef = useRef<HTMLDivElement>(null);
    const sliderRef = useRef<HTMLInputElement>(null);
    const playback = useRef<AnimationPlaybackControls | null>(null);
    /** The hand on the slider wins over the clock, from the very first pixel. */
    const isHeld = useRef(false);

    const isNear = useInView(frameRef, { margin: "900px 0px", once: true });
    const isSeen = useInView(frameRef, { amount: 0.45, once: true });
    const [isDrawn, setIsDrawn] = useState(false);
    const [mode, setMode] = useState<Mode>("live");
    const report = useWeather(isNear);

    /** The moment on screen, in milliseconds. */
    const shown = useMotionValue(0);
    const clock = useTransform(shown, (time) => (time ? clockTime(time) : ""));

    /** When today began. 0 until the clock starts, and until then the slider stays out of sight. */
    const [midnight, setMidnight] = useState(0);
    const today = useMemo(() => {
        const noon = midnight + DAY / 2;
        return {
            sunrise: crossing(midnight, noon, PIER) ?? noon,
            sunset: crossing(noon, midnight + DAY, PIER) ?? noon,
        };
    }, [midnight]);

    const describe = useCallback(
        (time: number) => {
            if (!time) return "";
            const weather = weatherAt(report, time);
            const now = Date.now();
            const when =
                Math.abs(time - now) < 2 * MINUTE
                    ? text.now
                    : time < startOfDay(now)
                      ? text.yesterday
                      : time < now
                        ? text.earlier
                        : text.later;
            if (!weather) return when[0].toUpperCase() + when.slice(1);
            return `${text.weather[weather.code] ?? text.weather[3]} and ${Math.round(weather.temperature)}°F ${when}`;
        },
        [report, text],
    );
    const line = useTransform(shown, describe);

    // The clock on the wall, for as long as nobody touches it.
    useEffect(() => {
        if (!isNear || mode !== "live") return;
        const tick = () => {
            const now = Date.now();
            setMidnight(startOfDay(now));
            shown.set(now);
        };
        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, [isNear, mode, shown]);

    const moveSlider = useCallback(
        (time: number) => {
            const slider = sliderRef.current;
            if (!slider || !time) return;
            if (!isHeld.current) slider.value = String(minutesIntoDay(time));
            slider.setAttribute("aria-valuetext", `${clockTime(time)}, ${describe(time)}`);
        },
        [describe],
    );
    useMotionValueEvent(shown, "change", moveSlider);
    useEffect(() => moveSlider(shown.get()), [moveSlider, shown, today]);

    const moveTo = useCallback(
        (time: number, seconds: number, onComplete?: () => void) => {
            playback.current?.stop();
            if (reducedMotion) {
                shown.set(time);
                onComplete?.();
                return;
            }
            playback.current = animate(shown, time, { duration: seconds, ease: [0.22, 0.4, 0.3, 1], onComplete });
        },
        [reducedMotion, shown],
    );

    const playTheDay = useCallback(() => {
        playback.current?.stop();
        isHeld.current = false;
        setMode("playing");
        const { moments, times } = lastDay(Date.now());
        playback.current = animate(shown, moments, {
            duration: PLAYBACK_SECONDS,
            times,
            ease: "linear",
            onComplete: () => setMode("live"),
        });
    }, [shown]);

    const backToNow = useCallback(() => {
        moveTo(Date.now(), 0.9, () => {
            isHeld.current = false;
            setMode("live");
        });
    }, [moveTo]);

    // The first time you see it, the last 24 hours go by and end at now. Unless you got to the slider first.
    const hasPlayed = useRef(false);
    useEffect(() => {
        if (!isSeen || !isDrawn || hasPlayed.current || reducedMotion) return;
        const start = window.setTimeout(() => {
            hasPlayed.current = true;
            if (!isHeld.current) playTheDay();
        }, 250);
        return () => window.clearTimeout(start);
    }, [isSeen, isDrawn, playTheDay, reducedMotion]);

    useEffect(() => () => playback.current?.stop(), []);

    const latest = useRef(report);
    useEffect(() => {
        latest.current = report;
    }, [report]);
    const moment = useCallback(() => {
        const time = shown.get() || Date.now();
        return { time, hour: minutesIntoDay(time) / 60, weather: weatherAt(latest.current, time) };
    }, [shown]);
    /** The river is as tall as the words that stand on it, plus some open water. */
    const shore = useCallback(() => {
        const [frame, water] = [frameRef.current, waterRef.current];
        return frame && water
            ? { river: frame.offsetHeight - water.offsetTop, open: water.offsetHeight }
            : { river: 1, open: 1 };
    }, []);
    const onReady = useCallback(() => setIsDrawn(true), []);

    const shareOfDay = (time: number) => (time - midnight) / DAY;

    return (
        // Always the dark palette: these words stand on water, not on the page.
        <div ref={frameRef} className={cn("dark", styles.frame)}>
            <div aria-hidden className={cn(styles.still, isDrawn && styles.gone)} />
            {isNear && (
                <Skyline
                    label={text.picture}
                    moment={moment}
                    shore={shore}
                    onReady={onReady}
                    className={cn(styles.picture, isDrawn && styles.drawn)}
                />
            )}
            <div ref={waterRef} className={styles.water} />

            <div className="container relative mx-auto px-container text-foreground">
                <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-[1fr_minmax(0,34rem)]">
                    <div>
                        <p className="eyebrow !text-foreground/80">{text.title}</p>
                        <p className="mt-3 min-h-[1em] text-5xl leading-none font-bold tracking-tighter tabular-nums md:text-7xl">
                            <motion.span>{clock}</motion.span>
                        </p>
                        {/* Room for the longest sentence, so nothing below it moves while the day goes by. */}
                        <p className="mt-3 min-h-14 leading-7 text-foreground/90 min-[22rem]:min-h-7 sm:text-lg">
                            <motion.span>{line}</motion.span>
                        </p>
                    </div>

                    <div className={cn(!midnight && "invisible")}>
                        <div
                            className={styles.day}
                            style={
                                {
                                    "--sunrise": shareOfDay(today.sunrise),
                                    "--sunset": shareOfDay(today.sunset),
                                } as CSSProperties
                            }
                        >
                            <input
                                ref={sliderRef}
                                type="range"
                                min={0}
                                max={1435}
                                step={5}
                                defaultValue={0}
                                aria-label={text.slider}
                                data-cursor="plain"
                                onChange={(event) => {
                                    isHeld.current = true;
                                    setMode("browsing");
                                    moveTo(midnight + Number(event.target.value) * MINUTE, 0.5);
                                }}
                            />
                            <span className={styles.sunrise}>
                                <Sunrise aria-hidden className="h-3.5 w-3.5" />
                                <span className="sr-only">{text.sunrise}</span>
                                {clockTime(today.sunrise)}
                            </span>
                            <span className={styles.sunset}>
                                <Sunset aria-hidden className="h-3.5 w-3.5" />
                                <span className="sr-only">{text.sunset}</span>
                                {clockTime(today.sunset)}
                            </span>
                        </div>
                        <div className="mt-4 flex flex-col items-start justify-between gap-x-8 gap-y-4 sm:flex-row sm:items-center">
                            <p className="max-w-sm text-sm leading-relaxed text-foreground/80">
                                {text.note}{" "}
                                {text.sources.map(({ what, link, href }: Source, i: number) => (
                                    <span key={href}>
                                        {what}{" "}
                                        <a
                                            href={href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="underline decoration-foreground/40 underline-offset-4 transition-colors duration-200 hover:text-foreground hover:decoration-foreground"
                                        >
                                            {link}
                                        </a>
                                        {i < text.sources.length - 1 ? ", " : ". "}
                                    </span>
                                ))}
                                {text.hint}
                            </p>
                            <button
                                type="button"
                                onClick={mode === "live" ? playTheDay : backToNow}
                                className={cn(
                                    "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-foreground/30 px-5 text-sm font-semibold transition-colors duration-200 hover:border-foreground/60 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/60",
                                    // Nothing to play for people who asked for less motion. It keeps its place, so nothing jumps.
                                    mode === "live" && "motion-reduce:invisible",
                                )}
                            >
                                {mode === "live" ? (
                                    <Play aria-hidden className="h-4 w-4" />
                                ) : (
                                    <Radio aria-hidden className="h-4 w-4" />
                                )}
                                {mode === "live" ? text.play : text.back}
                            </button>
                        </div>
                    </div>
                </div>
                {children}
            </div>
        </div>
    );
}
