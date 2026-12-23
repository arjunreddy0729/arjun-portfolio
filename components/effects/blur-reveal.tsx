"use client";

import { ReactNode } from "react";
import { motion } from "framer-motion";

interface BlurRevealProps {
    children: ReactNode;
    className?: string;
    delay?: number;
}

export function BlurReveal({
    children,
    className,
    delay = 0,
}: BlurRevealProps) {
    return (
        <motion.div
            // Lets the <noscript> styles in the layout show content without JavaScript.
            data-reveal=""
            initial={{ opacity: 0, filter: "blur(8px)", y: 20 }}
            whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            // Once, because text that blurs again on every pass is hard to read
            // while scrolling back. Only the bottom edge is inset: a margin on
            // all four sides never matches narrow elements at a phone's edge.
            viewport={{ once: true, margin: "0px 0px -60px 0px" }}
            transition={{ duration: 0.6, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
            className={className}
        >
            {children}
        </motion.div>
    );
}
