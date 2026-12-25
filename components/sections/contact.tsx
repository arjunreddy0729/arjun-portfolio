"use client";

import { ArrowUpRight } from "lucide-react";
import { BlurReveal } from "@/components/effects/blur-reveal";
import { SectionHeading } from "@/components/layout/section-heading";
import { ActionLink } from "@/components/widgets/action-link";
import { LiveSkyline } from "@/components/widgets/live-skyline";
import { useLanguage } from "@/providers/language-provider";

type SocialLink = { label: string; href: string };

export default function Contact() {
    const { content } = useLanguage();
    const { contact, social } = content;

    return (
        <section className="relative overflow-hidden border-t border-border bg-background pt-20 lg:pt-24">
            <div className="container mx-auto px-container relative z-10">

                <SectionHeading chapter="contact" title={contact.title}>
                    {contact.description}
                </SectionHeading>

                <BlurReveal>
                    <dl className="border-t border-border">
                        <Row label={contact.send_email} value={contact.email} href={`mailto:${contact.email}`} />
                        <Row label={contact.direct_line} value={contact.phone} href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`} />
                        <Row label={contact.based_in} value={contact.location} />
                    </dl>
                </BlurReveal>
            </div>

            <LiveSkyline>
                <footer className="mt-12 flex flex-col-reverse justify-between gap-8 border-t border-border py-8 md:flex-row md:items-center">
                    <p className="text-sm text-foreground/80">
                        © {new Date().getFullYear()} {content.hero.name}. {contact.all_rights_reserved}
                    </p>
                    <div className="flex flex-wrap gap-3">
                        {social.items.map((link: SocialLink) => (
                            <ActionLink key={link.label} href={link.href}>
                                {link.label}
                                <ArrowUpRight aria-hidden className="h-4 w-4" />
                            </ActionLink>
                        ))}
                    </div>
                </footer>
            </LiveSkyline>
        </section>
    );
}

function Row({ label, value, href }: { label: string; value: string; href?: string }) {
    return (
        <div className="flex flex-col justify-between gap-1 border-b border-border py-6 md:flex-row md:items-center md:py-7">
            <dt className="eyebrow">{label}</dt>
            <dd className="text-xl font-semibold tracking-tight sm:text-2xl lg:text-3xl">
                {href ? (
                    <a href={href} className="group inline-flex min-h-11 items-center gap-3 underline-offset-8 hover:underline">
                        {value}
                        <ArrowUpRight
                            aria-hidden
                            className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 lg:h-6 lg:w-6"
                        />
                    </a>
                ) : (
                    value
                )}
            </dd>
        </div>
    );
}
