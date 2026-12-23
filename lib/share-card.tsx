import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const SHARE_SIZE = { width: 1200, height: 630 };

/** The picture LinkedIn, iMessage, and Slack show when a page is shared. */
export async function shareCard({ prompt, title, body, footer }: { prompt: string; title: string; body: string; footer: string }) {
    const [regular, bold] = await Promise.all([
        readFile(join(process.cwd(), "assets/inter-400.ttf")),
        readFile(join(process.cwd(), "assets/inter-700.ttf")),
    ]);

    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    padding: "64px 72px",
                    background: "#0a0a0a",
                    color: "#fafafa",
                }}
            >
                <div style={{ display: "flex", fontSize: 30, color: "#8a8a8a" }}>{`> ${prompt}`}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
                    <div style={{ display: "flex", fontSize: 116, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }}>{title}</div>
                    <div style={{ display: "flex", fontSize: 40, lineHeight: 1.35, color: "#d0d0d0", maxWidth: 980 }}>{body}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#a3a3a3" }}>
                    <div style={{ width: 14, height: 14, borderRadius: 7, background: "#6ee7a0" }} />
                    {footer}
                </div>
            </div>
        ),
        {
            ...SHARE_SIZE,
            fonts: [
                { name: "Inter", data: regular, weight: 400 },
                { name: "Inter", data: bold, weight: 700 },
            ],
        },
    );
}
