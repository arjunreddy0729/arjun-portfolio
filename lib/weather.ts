/** The weather at one moment, in the terms the live view draws it. */
export type Weather = {
    /** Fahrenheit. */
    temperature: number;
    /** What the sky is doing, as a World Meteorological Organization code. */
    code: number;
    /** Share of the sky covered, 0 to 1: thick cloud below, thin cloud far above. */
    lowCloud: number;
    highCloud: number;
    /** Millimetres in an hour, as rain or as melted snow. */
    precipitation: number;
    /** Metres you can see. */
    visibility: number;
    /** Metres per second. */
    wind: number;
};

export type WeatherReport = (Weather & { time: number })[];

const isBetween = (value: number, low: number, high: number) => value >= low && value <= high;

export const isSnow = (code: number) => isBetween(code, 71, 77) || code === 85 || code === 86;
export const isFog = (code: number) => code === 45 || code === 48;
export const isRain = (code: number) => isBetween(code, 51, 67) || isBetween(code, 80, 82) || code >= 95;

/** Slides from one hour to the next, so nothing jumps while time runs. */
export function weatherAt(report: WeatherReport, time: number): Weather | null {
    if (report.length === 0) return null;
    const next = report.findIndex((hour) => hour.time > time);
    if (next === 0) return report[0];
    if (next === -1) return report[report.length - 1];

    const [before, after] = [report[next - 1], report[next]];
    const t = (time - before.time) / (after.time - before.time);
    const between = (key: keyof Weather) => before[key] + (after[key] - before[key]) * t;

    return {
        temperature: between("temperature"),
        code: (t < 0.5 ? before : after).code,
        lowCloud: between("lowCloud"),
        highCloud: between("highCloud"),
        precipitation: between("precipitation"),
        visibility: between("visibility"),
        wind: between("wind"),
    };
}
