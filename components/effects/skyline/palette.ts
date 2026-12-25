import type { Direction } from "@/lib/sky";
import type { Weather } from "@/lib/weather";
import { isFog } from "@/lib/weather";

export type Colour = [number, number, number];

const hex = (code: string): Colour => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16) / 255) as Colour;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const blend = (a: Colour, b: Colour, t: number) => a.map((v, i) => mix(v, b[i], t)) as Colour;
const ramp = (from: number, to: number, value: number) => clamp01((value - from) / (to - from));

/** What a moment looks like. The first three run down the sky, from overhead to the horizon. */
type Mood = {
    zenith: Colour;
    middle: Colour;
    low: Colour;
    /** Deep water, looking down into it. */
    water: Colour;
    /** The light that reaches walls in the shade. */
    shade: Colour;
    /** Clouds, where the light catches them and where it doesn't. */
    cloud: Colour;
    cloudShade: Colour;
};

type Key = { altitude: number } & Record<keyof Mood, string> & { evening?: Partial<Record<keyof Mood, string>> };

/**
 * A clear day, by the height of the sun. This view looks east, so the sun
 * comes up behind the towers, and at sunset the glow is behind you: the sky
 * over the city turns pink instead of orange.
 */
const CLEAR: Key[] = [
    { altitude: -18, zenith: "#070c1f", middle: "#101a3c", low: "#2c3768", water: "#050a1a", shade: "#0b1126", cloud: "#323a5e", cloudShade: "#151c38" },
    { altitude: -11, zenith: "#0a1235", middle: "#1d2759", low: "#4b4b82", water: "#070e24", shade: "#111736", cloud: "#4a4c78", cloudShade: "#20274d" },
    {
        altitude: -5, zenith: "#17235a", middle: "#51437f", low: "#c56f69", water: "#101736", shade: "#28264d", cloud: "#c0707b", cloudShade: "#453b6d",
        evening: { middle: "#4a4680", low: "#8a6c9c", cloud: "#8d6f9c" },
    },
    {
        altitude: -1, zenith: "#2b4a8c", middle: "#9474a3", low: "#f9a05e", water: "#1b2b54", shade: "#4d4870", cloud: "#ffa877", cloudShade: "#7d6491",
        evening: { middle: "#8a7cae", low: "#e3a4b4", cloud: "#f0a9ae" },
    },
    {
        altitude: 5, zenith: "#3672b7", middle: "#93b1d1", low: "#fcd99e", water: "#1f4168", shade: "#747d9c", cloud: "#fff0d8", cloudShade: "#b9a9b4",
        evening: { low: "#f0d0c6", cloud: "#ffe4cf" },
    },
    { altitude: 14, zenith: "#2c71b9", middle: "#6eacd9", low: "#d4e8f1", water: "#1c466d", shade: "#8794ad", cloud: "#ffffff", cloudShade: "#c3d0de" },
    { altitude: 40, zenith: "#2266b0", middle: "#4d9ad5", low: "#abd6ef", water: "#1a4a73", shade: "#94a2b8", cloud: "#ffffff", cloudShade: "#cbd8e5" },
    { altitude: 74, zenith: "#1c5ba6", middle: "#4190d1", low: "#a0cfed", water: "#184a75", shade: "#9ba9be", cloud: "#ffffff", cloudShade: "#cfdce8" },
];

/** The same day under a full lid of cloud. At night the city lights it from below. */
const CLOUDY: Key[] = [
    { altitude: -18, zenith: "#0f1429", middle: "#1e2342", low: "#453f5e", water: "#070b1a", shade: "#0c1122", cloud: "#454164", cloudShade: "#1b1f3b" },
    { altitude: -8, zenith: "#171d3a", middle: "#2c2f54", low: "#5a4e6c", water: "#0b1026", shade: "#161a35", cloud: "#5b5273", cloudShade: "#282b4c" },
    { altitude: -1, zenith: "#3b4666", middle: "#6b6a86", low: "#b5979a", water: "#1c2740", shade: "#454a63", cloud: "#b39ba3", cloudShade: "#5b5f7c" },
    { altitude: 6, zenith: "#61728a", middle: "#8e9bac", low: "#cfcdca", water: "#27394f", shade: "#727d8f", cloud: "#c9ced4", cloudShade: "#8593a5" },
    { altitude: 30, zenith: "#6d7f95", middle: "#a0adba", low: "#d9dee2", water: "#2b4058", shade: "#8c97a7", cloud: "#dde2e7", cloudShade: "#95a3b3" },
];

function moodAt(keys: Key[], altitude: number, isEvening: boolean): Mood {
    const next = keys.findIndex((key) => key.altitude > altitude);
    const after = next === -1 ? keys[keys.length - 1] : keys[next];
    const before = next === -1 ? after : keys[Math.max(0, next - 1)];
    const t = after === before ? 0 : ramp(before.altitude, after.altitude, altitude);
    const pick = (key: Key, name: keyof Mood) => hex((isEvening && key.evening?.[name]) || key[name]);
    const names = ["zenith", "middle", "low", "water", "shade", "cloud", "cloudShade"] as const;
    return Object.fromEntries(names.map((name) => [name, blend(pick(before, name), pick(after, name), t)])) as Mood;
}

/** Share of windows with the light on, hour by hour from midnight. Lowest just before dawn. */
const LIT = [0.22, 0.15, 0.11, 0.09, 0.09, 0.13, 0.22, 0.34, 0.42, 0.44, 0.44, 0.44, 0.44, 0.44, 0.44, 0.48, 0.55, 0.61, 0.6, 0.55, 0.48, 0.41, 0.34, 0.28];

export type Look = Mood & {
    haze: Colour;
    /** How quickly the city fades with distance. */
    hazeDensity: number;
    sunColour: Colour;
    /** Direct light on the walls, 0 when the sun is down or behind cloud. */
    sunlight: number;
    /** The glow around the sun, near the horizon most of all. */
    sunGlow: number;
    /** How much lamps and windows stand out: 0 at noon, 1 at night. */
    dark: number;
    lit: number;
    stars: number;
    /** Share of the sky under low, thick cloud, and under high, thin cloud. */
    lowCloud: number;
    highCloud: number;
    fog: number;
};

/** Everything the scene needs to know about one moment. Without a forecast, the sky is clear. */
export function lookOf(sun: Direction, moonUp: boolean, hour: number, weather: Weather | null): Look {
    const isEvening = sun.azimuth > 180;
    const lowCloud = weather?.lowCloud ?? 0;
    const highCloud = weather?.highCloud ?? 0;
    const fog = weather ? Math.max(isFog(weather.code) ? 1 : 0, 1 - ramp(1500, 7000, weather.visibility)) : 0;
    const lid = Math.max(ramp(0.5, 1, lowCloud), fog * 0.9, ramp(0.6, 1, highCloud) * 0.3);

    const clear = moodAt(CLEAR, sun.altitude, isEvening);
    const cloudy = moodAt(CLOUDY, sun.altitude, isEvening);
    const mood = Object.fromEntries(
        Object.keys(clear).map((name) => [name, blend(clear[name as keyof Mood], cloudy[name as keyof Mood], lid)]),
    ) as Mood;

    const dark = 1 - ramp(-7, 5, sun.altitude);
    const hourBefore = Math.floor(hour) % 24;
    const lit = mix(LIT[hourBefore], LIT[(hourBefore + 1) % 24], hour % 1);
    const golden = 1 - ramp(1, 9, sun.altitude);
    const warm = 1 - ramp(6, 24, sun.altitude);

    return {
        ...mood,
        haze: blend(mood.middle, mood.low, 0.55),
        hazeDensity: mix(1 / 6200, 1 / 3600, dark * 0.4) * (1 + lid * 0.4 + fog * 5),
        sunColour: blend(blend(hex("#fff6e6"), hex("#ffdfb0"), warm), hex("#ff9950"), golden),
        // The lower the sun, the straighter it shines on a wall.
        sunlight: ramp(-0.8, 3, sun.altitude) * (0.62 + golden * 0.33) * (1 - lid * 0.94) * (1 - highCloud * 0.25),
        sunGlow: ramp(-7, 0, sun.altitude) * mix(1, 0.4, ramp(4, 20, sun.altitude)) * (1 - lid * 0.75),
        dark,
        lit: lit * ramp(0.02, 0.55, Math.max(dark, lid * 0.3)),
        stars: ramp(-6, -13, sun.altitude) * (1 - ramp(0.1, 0.7, Math.max(lowCloud, highCloud * 0.7))) * (moonUp ? 0.8 : 1),
        lowCloud: Math.max(lowCloud, fog),
        highCloud,
        fog,
    };
}
