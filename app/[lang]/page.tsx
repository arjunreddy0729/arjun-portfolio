import ScrollProgress from "@/components/layout/scroll-progress";
import ManifestoFlow from "@/components/effects/manifesto-flow";
import StatusTicker from "@/components/effects/status-ticker";
import Hero from "@/components/sections/hero";
import Metrics from "@/components/sections/metrics";
import Projects from "@/components/sections/projects";
import Experience from "@/components/sections/experience";
import About from "@/components/sections/about";
import Stack from "@/components/sections/stack";
import Roadmap from "@/components/sections/roadmap";
import Credentials from "@/components/sections/credentials";
import Assistant from "@/components/sections/assistant";
import Contact from "@/components/sections/contact";
import { SITE_URL, APP_CONFIG } from "@/lib/constants";
import content from "@/contents/en.json";

/** Tells search engines which Arjun Reddy this is; it's a common name. */
const personSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: APP_CONFIG.PERSON,
  alternateName: content.hero.name,
  jobTitle: "AI Engineer",
  description: APP_CONFIG.DESC,
  url: SITE_URL,
  image: `${SITE_URL}${content.about.photo}`,
  alumniOf: content.about.education.map((item) => ({ "@type": "CollegeOrUniversity", name: item.school })),
  sameAs: content.social.items.map((item) => item.href),
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }} />
      <ScrollProgress />

      <main className="bg-background relative">

        <Hero />

        <div className="relative z-10 bg-background border-t border-border">

          <Metrics />

          <section id="projects">
            <Projects />
          </section>

          <ManifestoFlow />

          <section id="experience">
            <Experience />
          </section>

          <section id="about">
            <About />
          </section>

          <section id="stack">
            <Stack />
          </section>

          <section id="roadmap">
            <Roadmap />
          </section>

          <section id="certifications">
            <Credentials />
          </section>

          <section id="assistant">
            <Assistant />
          </section>

          <StatusTicker />

          <section id="contact">
            <Contact />
          </section>

        </div>

      </main >
    </>
  );
}
