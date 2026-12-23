import { DEFAULT_LOCALE } from "@/lib/i18n";
import { SHARE_SIZE, shareCard } from "@/lib/share-card";

export const alt = "Arjun Reddy, AI engineer. Builds AI apps that show their sources, respect permissions, and admit when they don't know.";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return [{ lang: DEFAULT_LOCALE }];
}

export default function Image() {
  return shareCard({
    prompt: "who is arjun reddy?",
    title: "Arjun Reddy",
    body: "An AI engineer who builds apps that show their sources, respect permissions, and admit when they don't know.",
    footer: "M.S. Computer Science, Stevens Institute of Technology",
  });
}
