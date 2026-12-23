"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import ThemeSwitcher from "@/components/widgets/theme-switcher";
import { useLanguage } from "@/providers/language-provider";
import { useLenis } from "@/providers/smooth-scroll-provider";

export default function Navbar() {
  const { content, language } = useLanguage();
  const pathname = usePathname();
  const lenis = useLenis();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sectionInView, setSectionInView] = useState<string>("");

  const isHome = pathname === `/${language}`;
  const active = isHome ? sectionInView : pathname.includes("/work/") ? "projects" : "";
  /** In-page on the home page; an ordinary link back to it from anywhere else. */
  const linkTo = (hash: string) => (isHome ? hash : `/${language}${hash === "#home" ? "" : hash}`);

  const navLinks = useMemo(() => [
    { name: content.nav.home, href: "#home" },
    { name: content.nav.projects, href: "#projects" },
    { name: content.nav.experience, href: "#experience" },
    { name: content.nav.about, href: "#about" },
    { name: content.nav.stack, href: "#stack" },
    { name: content.nav.roadmap, href: "#roadmap" },
    { name: content.nav.certifications, href: "#certifications" },
    { name: content.nav.assistant, href: "#assistant" },
    { name: content.nav.contact, href: "#contact" },
  ], [content.nav]);

  // The short list shown in the desktop pill; the mobile menu keeps every section.
  const pillLinks = useMemo(() => [
    { name: content.nav.projects, href: "#projects" },
    { name: content.nav.experience, href: "#experience" },
    { name: content.nav.about, href: "#about" },
    { name: content.nav.assistant, href: "#assistant" },
  ], [content.nav]);

  // Highlight whichever section occupies the middle band of the viewport.
  useEffect(() => {
    const ids = navLinks.map((link) => link.href.slice(1)).filter((id) => id !== "home");
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting));
        setSectionInView(ids.find((id) => visible.get(id)) ?? "");
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [navLinks, pathname]);

  // Lock scrolling only while the menu is open. Unlocking on every render
  // used to undo other locks, like the one the intro holds while it plays.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    lenis?.stop();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      lenis?.start();
    };
  }, [isMobileMenuOpen, lenis]);

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setIsMobileMenuOpen(false);
    if (!isHome) return;
    e.preventDefault();
    const targetId = href.replace("#", "");
    const elem = document.getElementById(targetId);

    if (elem || targetId === "home") {
      setTimeout(() => {
        if (lenis) {
          lenis.scrollTo(targetId === "home" ? 0 : elem!, {
            offset: targetId === "home" ? 0 : -80,
            duration: 1.5,
          });
        } else {
          if (targetId === "home") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            elem?.scrollIntoView({
              behavior: "smooth",
            });
          }
        }
      }, 100);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-[100] flex justify-center px-4 pt-4 sm:pt-5 pointer-events-none">
      <nav
        aria-label="Main"
        className="relative z-[110] pointer-events-auto flex items-center gap-1 rounded-full border border-border bg-background/80 backdrop-blur-xl p-1.5 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.45)]"
      >
        <Link
          href={linkTo("#home")}
          onClick={(e) => scrollToSection(e, "#home")}
          aria-label={isHome ? "Back to top" : content.nav.home}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background text-xs font-black tracking-tight transition-transform duration-300 hover:scale-105"
        >
          AR
        </Link>

        <ul className="hidden md:flex items-center">
          {pillLinks.map((link) => {
            const isActive = active === link.href.slice(1);
            return (
              <li key={link.href} className="relative">
                {isActive && (
                  <motion.span
                    layoutId="pill-active"
                    className="absolute inset-0 rounded-full bg-secondary/60"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Link
                  href={linkTo(link.href)}
                  onClick={(e) => scrollToSection(e, link.href)}
                  aria-current={isActive ? "true" : undefined}
                  className={`relative block px-4 py-2 text-sm font-medium transition-colors ${isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {link.name}
                </Link>
              </li>
            );
          })}
        </ul>

        <Link
          href={linkTo("#contact")}
          onClick={(e) => scrollToSection(e, "#contact")}
          className="hidden md:block rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-85"
        >
          {content.nav.contact}
        </Link>

        <div className="hidden md:flex items-center pl-1">
          <ThemeSwitcher />
        </div>

        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="md:hidden flex h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-medium text-foreground"
          aria-expanded={isMobileMenuOpen}
        >
          {isMobileMenuOpen ? <X aria-hidden size={18} /> : <Menu aria-hidden size={18} />}
          {isMobileMenuOpen ? "Close" : "Menu"}
        </button>
      </nav>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[90] bg-background md:hidden flex flex-col h-[100dvh] w-screen pointer-events-auto"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(var(--primary-rgb),0.05),transparent)] pointer-events-none" />
            <div className="absolute inset-0 bg-grid-white/[0.02] pointer-events-none" />

            <div className="flex flex-col flex-1 pt-24 sm:pt-32 pb-24 sm:pb-12 px-container overflow-y-auto relative z-10">
              <ul className="flex flex-col gap-6 sm:gap-8">
                {navLinks.map((link, i) => (
                  <motion.li
                    key={link.name}
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: 0.1 + (i * 0.05),
                      duration: 0.5,
                      ease: [0.22, 1, 0.36, 1]
                    }}
                  >
                    <Link
                      href={linkTo(link.href)}
                      onClick={(e) => scrollToSection(e, link.href)}
                      className="group flex items-baseline"
                    >
                      <span className="text-4xl font-black tracking-tighter uppercase text-foreground transition-all duration-300 group-hover:pl-4 group-hover:text-primary">
                        {link.name}
                      </span>
                    </Link>
                  </motion.li>
                ))}
              </ul>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="mt-8 flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  
                  <ThemeSwitcher />
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
