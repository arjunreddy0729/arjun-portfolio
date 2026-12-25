"use client";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import {
    animate,
    motion,
    useInView,
    useMotionValue,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
    type AnimationPlaybackControls,
} from "framer-motion";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLenis } from "@/providers/smooth-scroll-provider";
import type { CourtGalleryContent, CourtShot } from "@/types/project";
import styles from "./court-gallery.module.css";

/** A real pickleball court, in feet. u runs along it, v across it. */
const LENGTH = 44;
const WIDTH = 20;
const NET = LENGTH / 2;
/** The strip on each side of the net where nobody may volley. */
const KITCHEN = 7;
const BOX_LENGTH = NET - KITCHEN;
const BOX_WIDTH = WIDTH / 2;
/** How far behind the baseline the ball waits to be hit. */
const RUNOFF = 1.6;
/** Space the floating menu takes at the top of the screen, in pixels. */
const MENU = 88;

type Spot = { u: number; v: number };
type BallPosition = Spot & { z: number; spin: number };
type Arc = { from: BallPosition; to: Spot; apex: number; seconds: number };
type End = "near" | "far";
type Place = { end: End | "kitchen"; side: "first" | "second" };

/** Where the photos lie: the four service boxes, then the kitchen, in the order they are hit. */
const PLACES: Place[] = [
    { end: "near", side: "first" },
    { end: "far", side: "first" },
    { end: "near", side: "second" },
    { end: "far", side: "second" },
    { end: "kitchen", side: "first" },
];

/** The part of the court a phone should show for each end, along u: the net to just behind the baseline. */
const VIEWS: Record<End, [number, number]> = {
    near: [-3, NET + 0.5],
    far: [NET - 0.5, LENGTH + 3],
};

/** A serve starts behind the baseline and goes diagonally, as the rules say. */
const SERVE: BallPosition = { u: LENGTH + RUNOFF, v: WIDTH * 0.75, z: 0, spin: 0 };

const GRAVITY = 32;
/** Real time is a little slow to watch. */
const PACE = 0.72;

const LINES: [Spot, Spot][] = [
    [{ u: 0, v: 0 }, { u: LENGTH, v: 0 }],
    [{ u: 0, v: WIDTH }, { u: LENGTH, v: WIDTH }],
    [{ u: 0, v: 0 }, { u: 0, v: WIDTH }],
    [{ u: LENGTH, v: 0 }, { u: LENGTH, v: WIDTH }],
    [{ u: BOX_LENGTH, v: 0 }, { u: BOX_LENGTH, v: WIDTH }],
    [{ u: LENGTH - BOX_LENGTH, v: 0 }, { u: LENGTH - BOX_LENGTH, v: WIDTH }],
    [{ u: BOX_LENGTH, v: BOX_WIDTH }, { u: 0, v: BOX_WIDTH }],
    [{ u: LENGTH - BOX_LENGTH, v: BOX_WIDTH }, { u: LENGTH, v: BOX_WIDTH }],
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const endAt = ({ u }: Spot): End => (u < NET ? "near" : "far");

/** Where the ball comes down: in the photo's box, or in the kitchen across the net from the open photo. */
function landingSpot({ end, side }: Place, inPlay?: End): Spot {
    if (end === "kitchen") return { u: inPlay === "near" ? NET + 3.7 : NET - 3.7, v: BOX_WIDTH };
    const box = { u: end === "near" ? 0 : LENGTH - BOX_LENGTH, v: side === "first" ? 0 : BOX_WIDTH };
    return { u: box.u + BOX_LENGTH * 0.47, v: box.v + BOX_WIDTH * 0.47 };
}

function arc(from: BallPosition, to: Spot, apex: number): Arc {
    return { from, to, apex, seconds: 2 * Math.sqrt((2 * apex) / GRAVITY) * PACE };
}

/** One shot: over the net onto the photo, then two smaller bounces out past the baseline. */
function planShot(from: BallPosition, landing: Spot): Arc[] {
    const restU = endAt(landing) === "near" ? -RUNOFF : LENGTH + RUNOFF;
    // It keeps going the way it was hit.
    const slope = (landing.v - from.v) / Math.max(Math.abs(landing.u - from.u), 1);
    const rest = { u: restU, v: clamp(landing.v + slope * Math.abs(restU - landing.u), 1.5, WIDTH - 1.5) };
    const second = { u: lerp(landing.u, rest.u, 0.64), v: lerp(landing.v, rest.v, 0.64) };

    return [
        arc(from, landing, 9),
        arc({ ...landing, z: 0, spin: from.spin + 540 }, second, 2.4),
        arc({ ...second, z: 0, spin: from.spin + 700 }, rest, 0.7),
    ];
}

function positionAt(arcs: Arc[], time: number): BallPosition {
    let start = 0;
    for (const [index, { from, to, apex, seconds }] of arcs.entries()) {
        if (time <= start + seconds || index === arcs.length - 1) {
            const t = clamp((time - start) / seconds, 0, 1);
            return {
                u: lerp(from.u, to.u, t),
                v: lerp(from.v, to.v, t),
                z: from.z * (1 - t) + 4 * apex * t * (1 - t),
                spin: from.spin + (index === 0 ? 540 : 160) * t,
            };
        }
        start += seconds;
    }
    return arcs[0].from;
}

/**
 * Photos lying on a pickleball court. The ball flies over the net, and the
 * photo it lands on opens up in colour.
 */
export function CourtGallery({ gallery }: { gallery: CourtGalleryContent }) {
    const shots = gallery.shots.slice(0, PLACES.length);
    const headingId = useId();
    const reducedMotion = useReducedMotion();
    const lenis = useLenis();

    const stageRef = useRef<HTMLDivElement>(null);
    const ballRef = useRef<HTMLButtonElement>(null);
    const shadowRef = useRef<HTMLSpanElement>(null);
    const position = useRef<BallPosition>(SERVE);
    const flight = useRef<AnimationPlaybackControls | null>(null);
    const hovered = useRef(false);

    /** The last photo aimed at, whether or not the ball has landed. */
    const [target, setTarget] = useState(-1);
    const [open, setOpen] = useState<{ index: number; end: End } | null>(null);
    const [seen, setSeen] = useState<number[]>([]);
    const [flying, setFlying] = useState(false);
    const [bounce, setBounce] = useState<(Spot & { id: number }) | null>(null);

    const isNear = useInView(stageRef, { amount: 0.15, once: true });
    const isCentred = useInView(stageRef, { amount: 0.5, once: true });
    const next = (target + 1) % shots.length;
    const inPlay = open?.end;

    // The court lies flat like a real one, and turns to face you as you reach it.
    const { scrollYProgress } = useScroll({ target: stageRef, offset: ["start end", "start 30%"] });
    const lift = useTransform(scrollYProgress, [0, 1], [1, 0]);
    // While the ball is in the air the camera drops, so you can see how high it goes.
    const dip = useSpring(0, { stiffness: 70, damping: 17 });
    // On a wide screen it also swings along with the ball, which is when you see the net stand.
    const swing = useSpring(0, { stiffness: 70, damping: 17 });
    const pointerX = useSpring(0, { stiffness: 90, damping: 20 });
    const pointerY = useSpring(0, { stiffness: 90, damping: 20 });
    // Set after the first render, so the server and the browser draw the same thing.
    const sway = useMotionValue(1);
    useEffect(() => sway.set(reducedMotion ? 0 : 1), [reducedMotion, sway]);
    const rotateX = useTransform(() => sway.get() * (lift.get() * 52 + dip.get() * 24 - pointerY.get() * 3));
    const rotateY = useTransform(() => sway.get() * (pointerX.get() * 4 + swing.get() * 14));

    const place = useCallback((ball: BallPosition) => {
        position.current = ball;
        for (const element of [ballRef.current, shadowRef.current]) {
            element?.style.setProperty("--u", ball.u.toFixed(3));
            element?.style.setProperty("--v", ball.v.toFixed(3));
            element?.style.setProperty("--z", ball.z.toFixed(3));
        }
        ballRef.current?.style.setProperty("--spin", ball.spin.toFixed(1));
    }, []);

    const hit = useCallback(
        (index: number) => {
            // A ball still in the air is hit from where it is, like a volley.
            flight.current?.stop();
            setTarget(index);

            const from = position.current;
            const landing = landingSpot(PLACES[index], inPlay);
            const arcs = planShot(from, landing);
            const total = arcs.reduce((sum, { seconds }) => sum + seconds, 0);
            const land = () => {
                setOpen({ index, end: endAt(landing) });
                setSeen((list) => (list.includes(index) ? list : [...list, index]));
            };

            if (reducedMotion) {
                place(positionAt(arcs, total));
                land();
                return landing;
            }

            let landed = false;
            setFlying(true);
            dip.set(1);
            const stage = stageRef.current;
            const lyingDown = !!stage && stage.clientWidth > stage.clientHeight;
            swing.set(lyingDown ? Math.sign(landing.u - from.u) : 0);
            flight.current = animate(0, total, {
                duration: total,
                ease: "linear",
                onUpdate: (time) => {
                    place(positionAt(arcs, time));
                    if (landed || time < arcs[0].seconds) return;
                    landed = true;
                    dip.set(0);
                    swing.set(0);
                    land();
                    setBounce((last) => ({ ...landing, id: (last?.id ?? 0) + 1 }));
                },
                onComplete: () => setFlying(false),
            });
            return landing;
        },
        [dip, inPlay, place, reducedMotion, swing],
    );

    // A phone can't show the whole court at once, so the page follows the ball.
    const play = useCallback(
        (index: number) => {
            const landing = hit(index);
            const stage = stageRef.current?.getBoundingClientRect();
            if (!stage) return;

            let { top, height } = stage;
            if (height > stage.width) {
                const [from, to] = VIEWS[endAt(landing)];
                const foot = height / (LENGTH + 6);
                top += (from + 3) * foot;
                height = (to - from) * foot;
            }
            const lowest = window.innerHeight - 16 - height;
            if (lowest < MENU) return;

            const shift = top - clamp(top, MENU, lowest);
            if (Math.abs(shift) > 1) lenis?.scrollTo(window.scrollY + shift, { immediate: !!reducedMotion });
        },
        [hit, lenis, reducedMotion],
    );

    // The first serve plays by itself. After that, it's the visitor's turn.
    useEffect(() => {
        if (!isCentred || target !== -1) return;
        const serve = window.setTimeout(() => hit(0), reducedMotion ? 0 : 1500);
        return () => window.clearTimeout(serve);
    }, [hit, isCentred, reducedMotion, target]);

    useEffect(() => () => flight.current?.stop(), []);

    // The photo with keyboard focus can end up underneath the open one. Focus then goes to the one on top.
    useEffect(() => {
        if (!document.activeElement?.matches("[data-covered]")) return;
        stageRef.current?.querySelector<HTMLElement>("[data-open]")?.focus({ preventScroll: true });
    }, [open]);

    // Arrow keys work while the mouse is over the court, or focus is inside it.
    const step = useCallback(
        (key: string) => {
            if (key === "ArrowRight") play((target + 1) % shots.length);
            else if (key === "ArrowLeft") play((Math.max(target, 0) - 1 + shots.length) % shots.length);
            else return false;
            return true;
        },
        [play, shots.length, target],
    );

    useEffect(() => {
        const onKey = (event: globalThis.KeyboardEvent) => {
            const typing = (event.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable]");
            if (!hovered.current || typing || event.defaultPrevented) return;
            if (step(event.key)) event.preventDefault();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [step]);

    const onKeyDown = (event: KeyboardEvent) => {
        if (step(event.key)) event.preventDefault();
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== "mouse") return;
        hovered.current = true;
        const box = event.currentTarget.getBoundingClientRect();
        pointerX.set((event.clientX - box.left) / box.width - 0.5);
        pointerY.set((event.clientY - box.top) / box.height - 0.5);
    };

    const onPointerLeave = () => {
        hovered.current = false;
        pointerX.set(0);
        pointerY.set(0);
    };

    return (
        <section aria-labelledby={headingId} onKeyDown={onKeyDown} className="flex flex-col gap-6 pb-14 pt-2 xl:pb-20">
            {/* The same two columns as the job description above it. */}
            <div className="grid gap-x-16 gap-y-3 lg:grid-cols-[17rem_1fr] lg:items-end">
                <h4 id={headingId} className="text-balance text-2xl font-bold leading-tight tracking-tight md:text-3xl">
                    {gallery.title}
                </h4>
                <p className="max-w-3xl text-pretty leading-relaxed text-muted-foreground">{gallery.note}</p>
            </div>

            <div
                ref={stageRef}
                className={cn(styles.stage, !flying && styles.idle)}
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
            >
                <motion.div
                    data-reveal=""
                    data-ready={isNear || undefined}
                    data-play={inPlay}
                    className={styles.court}
                    style={{ rotateX, rotateY }}
                >
                    <span aria-hidden className={styles.surface} />
                    <span aria-hidden className={styles.kitchen} />
                    <CourtLines drawn={isNear} className={styles.linesTall} />
                    <CourtLines wide drawn={isNear} className={styles.linesWide} />

                    <ol>
                        {shots.map((shot, index) => (
                            <li key={shot.src}>
                                <Photo
                                    shot={shot}
                                    // Open, the photo from the kitchen belongs to the end it opened at.
                                    end={index === open?.index ? open.end : PLACES[index].end}
                                    side={PLACES[index].side}
                                    isOpen={index === open?.index}
                                    isSeen={seen.includes(index)}
                                    isCovered={index !== open?.index && PLACES[index].end === inPlay}
                                    // The ball is already at the open photo, so clicking that one sends it on.
                                    onHit={() => play(index === open?.index ? next : index)}
                                />
                            </li>
                        ))}
                    </ol>

                    <NetFromAbove drawn={isNear} className={styles.linesTall} />
                    <NetFromAbove wide drawn={isNear} className={styles.linesWide} />
                    <span aria-hidden className={styles.net} />

                    {bounce && (
                        <span
                            key={bounce.id}
                            aria-hidden
                            className={cn(styles.spot, styles.ripple)}
                            style={vars({ "--u": bounce.u, "--v": bounce.v })}
                        />
                    )}
                    <span
                        ref={shadowRef}
                        aria-hidden
                        className={cn(styles.spot, styles.shadow)}
                        style={vars({ "--u": SERVE.u, "--v": SERVE.v, "--z": 0 })}
                    />
                    <button
                        ref={ballRef}
                        type="button"
                        aria-hidden
                        tabIndex={-1}
                        data-cursor="plain"
                        onClick={() => play(next)}
                        className={cn(styles.spot, styles.ball)}
                        style={vars({ "--u": SERVE.u, "--v": SERVE.v, "--z": 0 })}
                    >
                        <Ball />
                    </button>
                </motion.div>

                <button
                    type="button"
                    data-end={endAt(landingSpot(PLACES[next], inPlay))}
                    aria-label={gallery.next}
                    onClick={() => play(next)}
                    className={cn(
                        styles.next,
                        "flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-foreground text-background shadow-xl transition-transform duration-200 hover:scale-108 active:scale-95",
                        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground/60",
                    )}
                >
                    <ArrowRight aria-hidden className="h-5 w-5" />
                </button>
            </div>

            <p className={cn(styles.hint, "text-sm text-muted-foreground md:text-center")}>
                <span className="pointer-coarse:hidden">{gallery.hint}</span>
                <span className="hidden pointer-coarse:inline">{gallery.hint_touch}</span>
            </p>
        </section>
    );
}

const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties;

function Photo({
    shot,
    end,
    side,
    isOpen,
    isSeen,
    isCovered,
    onHit,
}: Place & {
    shot: CourtShot;
    isOpen: boolean;
    isSeen: boolean;
    isCovered: boolean;
    onHit: () => void;
}) {
    const { wide, tall, open } = shot.crop;
    const image = {
        src: shot.src,
        fill: true,
        sizes: "(min-width: 768px) 42vw, 92vw",
        draggable: false,
    };

    return (
        <button
            type="button"
            aria-pressed={isOpen}
            tabIndex={isCovered ? -1 : undefined}
            data-reveal=""
            data-cursor="plain"
            data-end={end}
            data-side={side}
            data-shape={shot.upright ? "tall" : undefined}
            data-open={isOpen || undefined}
            data-seen={isSeen || undefined}
            data-covered={isCovered || undefined}
            onClick={onHit}
            className={styles.print}
            style={vars({
                "--wide-at": wide.at,
                "--wide-zoom": wide.zoom ?? 1,
                "--tall-at": tall.at,
                "--tall-zoom": tall.zoom ?? 1,
                "--open-at": open.at,
                "--open-zoom": open.zoom ?? 1,
            })}
        >
            <Image {...image} alt={shot.alt} className={styles.gray} />
            <span className={styles.colour}>
                <Image {...image} alt="" />
            </span>
            <span aria-hidden className={styles.dim} />
        </button>
    );
}

/** One drawing for the court lying down (`wide`), one for the court standing up. */
type Drawing = { wide?: boolean; drawn: boolean; className?: string };

const viewBox = (wide: boolean) => (wide ? `0 0 ${LENGTH} ${WIDTH}` : `0 0 ${WIDTH} ${LENGTH}`);

/** A line that draws itself from one spot to the other. */
function Line({ from, to, wide, drawn, delay, ...rest }: Omit<Drawing, "className"> & {
    from: Spot;
    to: Spot;
    delay: number;
    strokeWidth: number;
}) {
    return (
        <motion.path
            d={wide ? `M${from.u} ${from.v}L${to.u} ${to.v}` : `M${from.v} ${from.u}L${to.v} ${to.u}`}
            stroke="currentColor"
            strokeLinecap="square"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: drawn ? 1 : 0 }}
            transition={{ duration: 1.1, delay, ease: [0.65, 0, 0.35, 1] }}
            {...rest}
        />
    );
}

function CourtLines({ wide = false, drawn, className }: Drawing) {
    return (
        <svg aria-hidden data-reveal="" viewBox={viewBox(wide)} className={cn(styles.lines, className)}>
            {LINES.map(([from, to], index) => (
                <Line key={index} from={from} to={to} wide={wide} drawn={drawn} delay={0.1 + index * 0.07} strokeWidth={0.1} />
            ))}
        </svg>
    );
}

/** The net seen from above. It lies over the photos, so they slide under it. */
function NetFromAbove({ wide = false, drawn, className }: Drawing) {
    const mesh = useId();
    // A net is a little wider than the court.
    const [left, right]: [Spot, Spot] = [{ u: NET, v: -0.8 }, { u: NET, v: WIDTH + 0.8 }];
    const across = { start: left.v, size: right.v - left.v };
    const along = { start: NET - 0.5, size: 1 };
    const [x, y] = wide ? [along, across] : [across, along];

    return (
        <svg aria-hidden data-reveal="" viewBox={viewBox(wide)} className={cn(styles.lines, styles.netTop, className)}>
            <pattern id={mesh} width={0.25} height={0.25} patternUnits="userSpaceOnUse">
                <path d="M0.25 0H0V0.25" fill="none" stroke="currentColor" strokeWidth={0.05} />
            </pattern>
            <motion.rect
                x={x.start}
                y={y.start}
                width={x.size}
                height={y.size}
                fill={`url(#${mesh})`}
                initial={{ opacity: 0 }}
                animate={{ opacity: drawn ? 0.7 : 0 }}
                transition={{ duration: 0.6, delay: 1.3 }}
            />
            <Line from={left} to={right} wide={wide} drawn={drawn} delay={0.5} strokeWidth={0.18} />
            {[left, right].map(({ u, v }) => (
                <circle key={v} cx={wide ? u : v} cy={wide ? v : u} r={0.28} fill="currentColor" />
            ))}
        </svg>
    );
}

/** An outdoor pickleball: bright yellow, with holes. */
function Ball() {
    const shade = useId();
    const ring = (count: number, radius: number, size: number, turn = 0) =>
        Array.from({ length: count }, (_, i) => {
            const angle = (i / count) * Math.PI * 2 + turn;
            return (
                <circle
                    key={`${radius}-${i}`}
                    cx={(20 + Math.cos(angle) * radius).toFixed(2)}
                    cy={(20 + Math.sin(angle) * radius).toFixed(2)}
                    r={size}
                />
            );
        });

    return (
        <svg viewBox="0 0 40 40" className="block h-full w-full overflow-visible">
            <defs>
                <radialGradient id={shade} cx="0.36" cy="0.3" r="0.78">
                    <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
                    <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
                    <stop offset="1" stopColor="#1c2400" stopOpacity="0.6" />
                </radialGradient>
            </defs>
            <circle cx="20" cy="20" r="19.5" fill="#dcf24b" />
            <g fill="#5f6d10" className={styles.holes}>
                <circle cx="20" cy="20" r="2.7" />
                {ring(6, 9.2, 2.4)}
                {ring(9, 16, 1.7, 0.3)}
            </g>
            <circle cx="20" cy="20" r="19.5" fill={`url(#${shade})`} />
        </svg>
    );
}
