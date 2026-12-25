"use client";

import { useEffect, useRef } from "react";
import { createSkyline, type Moment } from "./scene";

type SkylineProps = {
    label: string;
    /** Read on every frame, so moving through the day never re-renders React. */
    moment: () => Moment;
    shore: () => { river: number; open: number };
    onReady: () => void;
    className?: string;
};

export default function Skyline({ label, moment, shore, onReady, className }: SkylineProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const skyline = createSkyline(canvas, { moment, shore, onFirstFrame: onReady });
        return () => skyline?.dispose();
    }, [moment, shore, onReady]);

    return <canvas ref={canvasRef} role="img" aria-label={label} className={className} />;
}
