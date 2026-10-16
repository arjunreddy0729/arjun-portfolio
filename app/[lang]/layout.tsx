import type { Metadata } from "next";
import { Inter, Syne, Playfair_Display } from "next/font/google";
import "../globals.css";
import SmoothScroll from "@/providers/smooth-scroll-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { LanguageProvider } from "@/providers/language-provider";
import { TokenIntro, INTRO_SEEN_SCRIPT } from "@/components/layout/token-intro";
import { CustomCursor } from "@/components/layout/custom-cursor";
import Navbar from "@/components/layout/navbar";
import { APP_CONFIG } from "@/lib/constants";
import { isValidLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getDictionary, getContents } from "@/lib/loaders";

const syne = Syne({ subsets: ["latin"], variable: "--font-syne" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Editorial serif used for the italic accent phrases in headings and copy.
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-playfair" });

export const metadata: Metadata = {
  title: APP_CONFIG.NAME,
  description: APP_CONFIG.DESC,
};

export function generateStaticParams() {
  return [{ lang: 'en' }];
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  if (!isValidLocale(lang)) {
    notFound();
  }

  const [dictionary, contents] = await Promise.all([
    getDictionary(lang),
    getContents(lang),
  ]);

  return (
    <html lang={lang} suppressHydrationWarning>
      <body className={`${inter.variable} ${syne.variable} ${playfair.variable} font-sans bg-background text-foreground antialiased`}>
        {/* First thing in <body>, so it runs before the intro is painted. A
            hand-written <head> script collided with Next's own head scripts
            during hydration. */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_SEEN_SCRIPT }} />
        <LanguageProvider lang={lang} dictionary={dictionary} contents={contents}>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
          >
            <CustomCursor />
            <TokenIntro />
            {/* Without JavaScript the intro can't be dismissed, so never show it. */}
            <noscript>
              <style>{`.token-intro{display:none!important}`}</style>
            </noscript>
            <SmoothScroll>
              <Navbar />
              {children}
            </SmoothScroll>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}