/** Change this in one place (or set NEXT_PUBLIC_SITE_URL) when the domain changes. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://arjun-portfolio-tawny.vercel.app").replace(/\/$/, "");

export const APP_CONFIG = {
    PERSON: "Kadari Arjun Reddy",
    NAME: "Kadari Arjun Reddy | AI Engineer",
    DESC: "Kadari Arjun Reddy is an AI engineer with a master's in Computer Science from Stevens Institute of Technology. He builds AI apps that show their sources, respect permissions, and admit when they don't know.",
} as const;
