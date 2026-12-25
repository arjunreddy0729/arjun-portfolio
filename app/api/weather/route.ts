import { NextResponse } from 'next/server';
import type { WeatherReport } from '@/lib/weather';

export const runtime = 'nodejs';

/** The forecast itself changes every 15 minutes, so asking more often gains nothing. */
const REVALIDATE_SECONDS = 900;

const MEASURES = [
    'temperature_2m',
    'weather_code',
    'cloud_cover_low',
    'cloud_cover_mid',
    'cloud_cover_high',
    'precipitation',
    'visibility',
    'wind_speed_10m',
] as const;

/** Open-Meteo needs no key. The place is fixed here, so this can't be used to look up anywhere else. */
const FORECAST = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: '40.716',
    longitude: '-74.031',
    current: MEASURES.join(','),
    hourly: MEASURES.join(','),
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'ms',
    timeformat: 'unixtime',
    timezone: 'America/New_York',
    past_days: '1',
    forecast_days: '2',
})}`;

type Moment = Record<(typeof MEASURES)[number] | 'time', number>;
type Forecast = { current: Moment; hourly: Record<keyof Moment, number[]> };

/** Enough for the last 24 hours and the rest of today, in seconds. */
const REACH = 27 * 3600;

const round = (value: number, step: number) => Math.round(value / step) * step;

/** Yesterday, today and tomorrow in Jersey City, hour by hour, with this moment in its place. */
export async function GET() {
    try {
        const response = await fetch(FORECAST, {
            next: { revalidate: REVALIDATE_SECONDS },
            signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) throw new Error(`Forecast replied ${response.status}`);

        const { current, hourly } = (await response.json()) as Forecast;
        const hours = hourly.time.map(
            (_, i) => Object.fromEntries(Object.entries(hourly).map(([key, list]) => [key, list[i]])) as Moment,
        );
        // The nearest hour would pull "now" away from what it is really like outside.
        const others = hours.filter(({ time }) => {
            const away = Math.abs(time - current.time);
            return away > 1800 && away < REACH;
        });

        const report: WeatherReport = [...others, current]
            .sort((a, b) => a.time - b.time)
            .map((moment) => ({
                time: moment.time * 1000,
                temperature: moment.temperature_2m,
                code: moment.weather_code,
                lowCloud: round(Math.max(moment.cloud_cover_low, moment.cloud_cover_mid * 0.8) / 100, 0.01),
                highCloud: moment.cloud_cover_high / 100,
                precipitation: moment.precipitation,
                visibility: round(moment.visibility ?? 20000, 100),
                wind: moment.wind_speed_10m,
            }));

        return NextResponse.json(report, {
            headers: { 'cache-control': `public, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=3600` },
        });
    } catch (error) {
        console.error('Weather is unavailable:', error);
        return NextResponse.json([], { status: 502, headers: { 'cache-control': 'no-store' } });
    }
}
