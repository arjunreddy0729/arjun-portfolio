"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import { useScroll, useTransform, useMotionTemplate, motion } from "framer-motion";
import { useLanguage } from "@/providers/language-provider";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { ContactModal } from "@/components/modals/contact-modal";
import dynamic from "next/dynamic";

// Three.js is ~150 KB gzipped; load it after hydration so it never blocks first paint.
const HyperspaceField = dynamic(() => import("@/components/effects/hyperspace-field"), { ssr: false });

/** Tiles rendered per column before the loop duplicate. */
const TILES_PER_COLUMN = 6;

/** Black and white. Lifted in dark mode, where the night photos would disappear. */
const PHOTO_STYLE =
    "object-cover object-center grayscale contrast-[1.08] brightness-[0.8] dark:contrast-100 dark:brightness-140";

export default function Hero() {
    const { content } = useLanguage();
    const containerRef = useRef<HTMLDivElement>(null);
    const [contactOpen, setContactOpen] = useState(false);

    const { scrollY } = useScroll();
    const opacity = useTransform(scrollY, [0, 800], [1, 0]);
    const scale = useTransform(scrollY, [0, 800], [1, 0.94]);
    const y = useTransform(scrollY, [0, 800], [0, -150]);
    const blurValue = useTransform(scrollY, [0, 800], [0, 10]);
    const filter = useMotionTemplate`blur(${blurValue}px)`;
    // Gallery photos come from contents/en.json so adding one is a content edit.
    const configuredGallery: string[] | undefined = content?.hero?.gallery;

    const { col1Images, col2Images } = useMemo(() => {
        const gallery = configuredGallery?.length
            ? configuredGallery
            : ["/hero-slider/profile.jpeg"];

        // Two columns scroll in opposite directions. With a single photo both
        // columns show it; with several, alternate so neighbouring tiles differ.
        const split = gallery.length > 1
            ? [gallery.filter((_, i) => i % 2 === 0), gallery.filter((_, i) => i % 2 === 1)]
            : [gallery, gallery];

        // Repeat until each column has enough tiles to fill the viewport, then
        // duplicate once more so the marquee loop has no visible seam.
        const fill = (list: string[]) => {
            const out: string[] = [];
            while (out.length < TILES_PER_COLUMN) out.push(...list);
            const trimmed = out.slice(0, TILES_PER_COLUMN);
            return [...trimmed, ...trimmed];
        };

        return { col1Images: fill(split[0]), col2Images: fill(split[1]) };
    }, [configuredGallery]);

    // Both buttons are plain links underneath, so they work before (or without)
    // JavaScript; these only make them nicer.
    const scrollToProjects = (event: MouseEvent) => {
        event.preventDefault();
        document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
    };
    const openContact = (event: MouseEvent) => {
        event.preventDefault();
        setContactOpen(true);
    };

    return (
        <section
            ref={containerRef}
            // --photos is the room the photo strip takes on wide screens. --name-fit is the largest
            // the name can be without covering it: "ARJUN REDDY" in Inter is 6.65 times as wide as its font size.
            className="sticky top-0 h-screen w-full flex flex-col justify-between bg-background px-container md:px-16 pt-28 pb-12 sm:pt-32 sm:pb-16 2xl:pb-24 short:pb-6 overflow-hidden lg:[--photos:31rem] xl:[--photos:33.5rem] 2xl:[--photos:39rem] [--name-fit:calc((100vw-var(--photos)-4.5rem)/6.7)]"
            id="home"
        >
            <HyperspaceField />

            <motion.div
                aria-hidden
                style={{ opacity }}
                // On phones and tablets the photos fade out just above the text, so nothing is read over
                // them. The text is about 29rem tall there, so the fade is measured from the bottom.
                className="absolute top-0 right-6 sm:right-12 md:right-16 lg:right-24 2xl:right-36 bottom-0 h-full w-55 sm:w-65 md:w-85 lg:w-100 xl:w-110 2xl:w-120 flex gap-3 sm:gap-4 px-2 overflow-hidden z-5 pointer-events-none select-none mix-blend-luminosity max-lg:[mask-image:linear-gradient(to_top,transparent_29rem,black_37rem)]"
            >
                <div className="max-md:hidden flex-1 h-full overflow-hidden relative">
                    <motion.div
                        animate={{ y: ["0%", "-50%"] }}
                        transition={{
                            ease: "linear",
                            duration: 32,
                            repeat: Infinity
                        }}
                        className="flex flex-col gap-3 sm:gap-4 pt-4"
                    >
                        {col1Images.map((src, idx) => (
                            <div key={idx} className="w-full aspect-3/4 relative overflow-hidden rounded-4xl border border-border/5">
                                <Image
                                    src={src}
                                    alt=""
                                    fill
                                    // This column is hidden on phones, so they fetch the smallest file.
                                    sizes="(max-width: 767px) 1px, 224px"
                                    // First tile of each track is above the fold and is the LCP element.
                                    priority={idx === 0}
                                    loading={idx === 0 ? undefined : "lazy"}
                                    className={PHOTO_STYLE}
                                />
                            </div>
                        ))}
                    </motion.div>
                </div>

                <div className="flex-1 h-full overflow-hidden relative">
                    <motion.div
                        animate={{ y: ["-50%", "0%"] }}
                        transition={{
                            ease: "linear",
                            duration: 32,
                            repeat: Infinity
                        }}
                        className="flex flex-col gap-3 sm:gap-4 pt-4"
                    >
                        {col2Images.map((src, idx) => (
                            <div key={idx} className="w-full aspect-3/4 relative overflow-hidden rounded-4xl border border-border/5">
                                <Image
                                    src={src}
                                    alt=""
                                    fill
                                    sizes="(max-width: 639px) 192px, 240px"
                                    priority={idx === 0}
                                    loading={idx === 0 ? undefined : "lazy"}
                                    className={PHOTO_STYLE}
                                />
                            </div>
                        ))}
                    </motion.div>
                </div>

                <div className="absolute inset-0 bg-linear-to-t from-background via-transparent to-background pointer-events-none z-10" />
            </motion.div>

            <motion.div
                style={{ opacity, scale, y, filter }}
                className="relative z-20 flex-1 flex flex-col gap-6 sm:gap-12 xl:gap-16 short:gap-6 justify-end w-full h-full will-change-[opacity,transform,filter]"
            >

                <div aria-hidden className="flex justify-end items-start w-full short:hidden">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-px h-12 bg-border relative overflow-hidden">
                            <motion.div
                                className="absolute top-0 left-0 w-full h-1/2 bg-foreground"
                                animate={{
                                    y: ["0%", "100%", "0%"]
                                }}
                                transition={{
                                    duration: 2.5,
                                    repeat: Infinity,
                                    ease: "easeInOut"
                                }}
                            />
                        </div>
                        <span className="text-xs font-mono tracking-[0.3em] uppercase text-muted-foreground [writing-mode:vertical-lr]">
                            SCROLL
                        </span>
                    </div>
                </div>

                <div className="w-full mt-auto flex flex-col justify-center relative z-20 mix-blend-difference">
                    <div className="mb-6 sm:mb-8 short:hidden">
                        <span className="inline-flex items-center gap-2.5 text-xs font-mono uppercase tracking-normal sm:tracking-[0.15em] text-foreground/80 border border-border rounded-full px-3.5 sm:px-4 py-2">
                            <span className="relative flex w-1.5 h-1.5">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60" />
                                <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-signal" />
                            </span>
                            {content.hero.availability}
                        </span>
                    </div>

                    <div className="overflow-hidden">
                        <h1 className="text-[length:min(3rem,13.5vw)] sm:text-6xl md:text-7xl lg:text-[length:min(6rem,var(--name-fit))] xl:text-[length:min(8rem,var(--name-fit))] 2xl:text-[length:min(8.75rem,var(--name-fit))] max-lg:short:text-[length:min(3rem,13.5vw)] font-black tracking-tighter leading-[0.85] text-foreground uppercase whitespace-nowrap">
                            {content.hero.name}
                        </h1>
                    </div>
                </div>

                <div className="space-y-6 sm:space-y-10 short:space-y-5">
                    <p className="text-lg 2xl:text-xl text-foreground/80 leading-relaxed max-w-xl lg:max-w-md xl:max-w-xl">
                        {content.hero.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 xl:gap-4">
                        <a
                            href="#projects"
                            data-robot="Yes"
                            onClick={scrollToProjects}
                            className="w-fit group relative flex h-12 xl:h-16 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-border/50 bg-foreground px-6 xl:px-10 text-background transition-all duration-500 ease-out hover:bg-background hover:border-foreground/30 hover:text-foreground sm:shadow-2xl hover:-translate-y-0.5"
                        >
                            <div className="absolute inset-0 flex h-full w-full justify-center -translate-x-full -skew-x-12 group-hover:duration-1000 group-hover:translate-x-full">
                                <div className="relative h-full w-8 bg-background/20 dark:bg-foreground/10" />
                            </div>
                            <span className="relative z-10 flex items-center gap-2 xl:gap-3 text-xs xl:text-base font-semibold tracking-[0.15em] uppercase">
                                {content.hero.cta_primary}
                                <ArrowDown aria-hidden className="w-3.5 xl:w-5 h-3.5 xl:h-5 transition-transform duration-500 group-hover:translate-y-0.5" />
                            </span>
                        </a>

                        <a
                            href={content.resume.file}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-fit group relative flex h-12 xl:h-16 items-center justify-center gap-2 xl:gap-3 rounded-full border border-foreground/30 px-5 xl:px-8 text-xs xl:text-base font-semibold tracking-[0.15em] uppercase text-foreground transition-all duration-500 hover:border-foreground/60 hover:bg-foreground/10 backdrop-blur-sm"
                        >
                            {content.resume.title}
                            <span className="sr-only"> (PDF, opens in a new tab)</span>
                            <ArrowUpRight aria-hidden className="w-3.5 xl:w-5 h-3.5 xl:h-5 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </a>

                        <a
                            href="#contact"
                            data-robot="ThumbsUp"
                            onClick={openContact}
                            className="w-fit group relative flex h-12 xl:h-16 cursor-pointer items-center justify-center px-5 xl:px-8 text-muted-foreground transition-all duration-500 hover:text-foreground hover:bg-secondary/15 rounded-full border border-border sm:border-transparent hover:border-border/30 backdrop-blur-sm"
                        >
                            <span className="relative z-10 text-xs xl:text-base font-semibold tracking-[0.15em] uppercase flex items-center gap-2 xl:gap-3">
                                {content.hero.cta_secondary}
                            </span>
                        </a>
                    </div>
                </div>

            </motion.div>

            <ContactModal open={contactOpen} onOpenChange={setContactOpen} />
        </section>
    );
}