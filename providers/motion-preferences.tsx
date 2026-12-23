"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/** Drops movement, and keeps simple fades, for people who ask for less motion. */
export function MotionPreferences({ children }: { children: ReactNode }) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
