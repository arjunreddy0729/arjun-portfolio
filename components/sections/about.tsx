"use client";

import Image from "next/image";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { HangingProfile } from "@/components/widgets/hanging-profile";
import { useLanguage } from "@/providers/language-provider";
import type { EducationItem } from "@/types/project";

export default function About() {
    const { content } = useLanguage();
    const { photo, intro, body, education, coursework, coursework_title } = content.about;

    return (
        <section className="relative w-full overflow-hidden border-t border-border container-void bg-background text-foreground">
            <div className="container mx-auto grid gap-x-16 gap-y-10 px-container xl:grid-cols-[18.75rem_1fr] xl:gap-x-24">

                <div>
                    <SectionHeading chapter="about" title={content.about.title} className="mb-0 md:mb-0" />
                    <BlurReveal className="mt-10 hidden xl:block">
                        <HangingProfile photo={photo} name={content.hero.name} caption="AI Engineer" />
                    </BlurReveal>
                </div>

                <div className="flex flex-col gap-14 xl:gap-20 xl:pt-10">
                    <div className="flex flex-col gap-8">
                        <BlurReveal className="flex items-start gap-5">
                            <Image
                                src={photo}
                                alt={`${content.hero.name}, smiling, with the New York skyline at night behind`}
                                width={320}
                                height={320}
                                sizes="80px"
                                className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-20 sm:w-20 xl:hidden"
                            />
                            <p className="text-2xl font-light leading-snug tracking-tight sm:text-3xl xl:text-5xl xl:leading-[1.15]">
                                {intro}
                            </p>
                        </BlurReveal>

                        <BlurReveal className="flex max-w-2xl flex-col gap-5 text-lg leading-relaxed text-muted-foreground">
                            {body.map((paragraph: string, index: number) => (
                                <p key={index}>{paragraph}</p>
                            ))}
                        </BlurReveal>
                    </div>

                    <div className="grid gap-10 md:grid-cols-2 xl:gap-16">
                        <BlurReveal className="flex flex-col gap-5">
                            <h3 className="eyebrow">{content.about.education_title}</h3>
                            <ul className="flex flex-col divide-y divide-border border-y border-border">
                                {education.map((item: EducationItem) => (
                                    <li key={item.school} className="flex flex-col gap-1 py-5">
                                        <span className="text-lg font-semibold leading-snug">{item.school}</span>
                                        <span className="text-muted-foreground">{item.degree}</span>
                                        <span className="mt-1 text-sm text-muted-foreground">
                                            <span className="font-semibold text-foreground">{item.grade}</span>
                                            {" · "}
                                            {item.period}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </BlurReveal>

                        <BlurReveal className="flex flex-col gap-5">
                            <h3 className="eyebrow">{coursework_title}</h3>
                            <ul className="flex flex-wrap gap-2">
                                {coursework.map((course: string) => (
                                    <li key={course} className="rounded-full border border-border px-4 py-2 text-sm text-foreground/85">
                                        {course}
                                    </li>
                                ))}
                            </ul>
                        </BlurReveal>
                    </div>
                </div>
            </div>
        </section>
    );
}
