/**
 * Where the sun, the moon and the stars are, for one place on Earth.
 * Low-precision formulas from the Astronomical Almanac: good to about a third
 * of a degree, which is less than the width of the moon.
 */

const RAD = Math.PI / 180;
const DAY = 86_400_000;

export type Place = { latitude: number; longitude: number };

/** Degrees. Azimuth runs clockwise from north, altitude up from the horizon. */
export type Direction = { azimuth: number; altitude: number };

const sin = (degrees: number) => Math.sin(degrees * RAD);
const cos = (degrees: number) => Math.cos(degrees * RAD);
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

/** Days since noon on 1 January 2000, which is where the formulas start counting. */
const daysSince2000 = (time: number) => time / DAY - 10957.5;

/** How far the sky has turned above this longitude, in degrees. */
export const siderealAngle = (time: number, { longitude }: Place) =>
    wrap(280.46062 + 360.98564737 * daysSince2000(time) + longitude);

/** From a fixed spot among the stars to a spot above the horizon. */
export function toHorizon(rightAscension: number, declination: number, sidereal: number, latitude: number): Direction {
    const hourAngle = sidereal - rightAscension;
    const altitude =
        Math.asin(sin(latitude) * sin(declination) + cos(latitude) * cos(declination) * cos(hourAngle)) / RAD;
    const azimuth =
        Math.atan2(
            -cos(declination) * sin(hourAngle),
            sin(declination) * cos(latitude) - cos(declination) * cos(hourAngle) * sin(latitude),
        ) / RAD;
    return { azimuth: wrap(azimuth), altitude };
}

/** The sun and the moon are easier to describe along the ecliptic, so convert from there. */
function fromEcliptic(longitude: number, latitude: number, time: number, place: Place): Direction {
    const tilt = 23.439 - 0.0000004 * daysSince2000(time);
    const rightAscension =
        Math.atan2(sin(longitude) * cos(tilt) - Math.tan(latitude * RAD) * sin(tilt), cos(longitude)) / RAD;
    const declination = Math.asin(sin(latitude) * cos(tilt) + cos(latitude) * sin(tilt) * sin(longitude)) / RAD;
    return toHorizon(rightAscension, declination, siderealAngle(time, place), place.latitude);
}

export function sunAt(time: number, place: Place): Direction {
    const d = daysSince2000(time);
    const anomaly = 357.528 + 0.9856003 * d;
    return fromEcliptic(280.46 + 0.9856474 * d + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly), 0, time, place);
}

export function moonAt(time: number, place: Place): Direction {
    const t = daysSince2000(time) / 36525;
    const longitude =
        218.32 +
        481267.881 * t +
        6.29 * sin(135 + 477198.87 * t) -
        1.27 * sin(259.3 - 413335.36 * t) +
        0.66 * sin(235.7 + 890534.22 * t) +
        0.21 * sin(269.9 + 954397.74 * t) -
        0.19 * sin(357.5 + 35999.05 * t) -
        0.11 * sin(186.5 + 966404.03 * t);
    const latitude =
        5.13 * sin(93.3 + 483202.02 * t) +
        0.28 * sin(228.2 + 960400.89 * t) -
        0.28 * sin(318.3 + 6003.15 * t) -
        0.17 * sin(217.6 - 407332.21 * t);

    const { azimuth, altitude } = fromEcliptic(longitude, latitude, time, place);
    // The moon is close enough that standing on the ground, not at the centre of the Earth, lowers it.
    return { azimuth, altitude: altitude - 0.95 * cos(altitude) };
}

/** The top edge of the sun touches the horizon here, once the air has bent its light. */
const SUNRISE_ALTITUDE = -0.833;

/** The moment the sun crosses the horizon between two times, or null if it doesn't. */
export function crossing(from: number, to: number, place: Place): number | null {
    const above = (time: number) => sunAt(time, place).altitude > SUNRISE_ALTITUDE;
    if (above(from) === above(to)) return null;
    let [low, high] = [from, to];
    while (high - low > 1000) {
        const middle = (low + high) / 2;
        if (above(middle) === above(from)) low = middle;
        else high = middle;
    }
    return high;
}
