"use client";

import { useEffect, useState } from "react";
import type { WeatherReport } from "@/lib/weather";

/** As often as the forecast itself changes. */
const REFRESH_MS = 15 * 60_000;

/** The weather in Jersey City around now, or an empty report until it arrives. Waits until it's wanted. */
export function useWeather(isWanted: boolean): WeatherReport {
    const [report, setReport] = useState<WeatherReport>([]);

    useEffect(() => {
        if (!isWanted) return;
        const controller = new AbortController();
        const load = () =>
            fetch("/api/weather", { signal: controller.signal })
                .then((response) => (response.ok ? response.json() : []))
                .then((next: WeatherReport) => next.length > 0 && setReport(next))
                .catch(() => {});

        load();
        const timer = window.setInterval(load, REFRESH_MS);
        return () => {
            controller.abort();
            window.clearInterval(timer);
        };
    }, [isWanted]);

    return report;
}
