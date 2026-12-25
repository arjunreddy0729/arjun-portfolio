/**
 * The live view is painted in four layers, back to front: the sky, the stars,
 * the city (drawn on its own first, because the river needs it twice), and
 * the front, which puts clouds, city, river and weather together.
 *
 * Positions are in CSS pixels, measured from the middle of the far shore.
 */
const COMMON = /* glsl */ `
    uniform vec2 uSize;
    uniform float uRiver;
    uniform float uScale;
    uniform float uCentre;
    uniform float uPixelRatio;
    uniform float uTime;

    float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
    }

    float noise(vec2 p) {
        vec2 cell = floor(p);
        vec2 t = fract(p);
        t = t * t * (3.0 - 2.0 * t);
        return mix(
            mix(hash(cell), hash(cell + vec2(1.0, 0.0)), t.x),
            mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), t.x),
            t.y
        );
    }
`;

const PLACE = /* glsl */ `
    vec2 fromShore() {
        return gl_FragCoord.xy / uPixelRatio - vec2(uSize.x * 0.5, uRiver);
    }
`;

const SKY = /* glsl */ `
    uniform vec3 uZenith;
    uniform vec3 uMiddle;
    uniform vec3 uLow;
    uniform vec2 uSun;
    uniform vec3 uSunColour;
    uniform float uSunGlow;
    uniform vec2 uMoon;
    uniform float uMoonGlow;

    const float BANDS = 18.0;
    /** The last few bands hand over to the page, so the sky grows out of it. */
    const float FADING = 4.0;

    /** Flat bands of colour, thinner towards the horizon, like a screen print. */
    float bandAt(float height) {
        float share = clamp(height / (uSize.y - uRiver), 0.0, 1.0);
        return min(floor(BANDS * pow(share, 0.68)), BANDS - 1.0);
    }

    float presence(float height) {
        return 1.0 - clamp((bandAt(height) + 1.0 - (BANDS - FADING)) / FADING, 0.0, 1.0);
    }

    float rings(vec2 p, vec2 centre, float width) {
        return exp(-0.46 * floor(length(p - centre) / width));
    }

    vec3 skyAt(vec2 p) {
        float t = (bandAt(p.y) + 0.5) / BANDS;
        vec3 colour = t < 0.5 ? mix(uLow, uMiddle, t * 2.0) : mix(uMiddle, uZenith, t * 2.0 - 1.0);
        float ring = uScale * 0.04;
        colour = mix(colour, uSunColour, uSunGlow * 0.62 * rings(p, uSun, ring));
        return mix(colour, vec3(0.74, 0.8, 0.95), uMoonGlow * 0.16 * rings(p, uMoon, ring * 0.8));
    }
`;

/** One triangle that covers the whole picture. */
export const COVER_VERTEX = /* glsl */ `
    void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }
`;

export const SKY_FRAGMENT = /* glsl */ `
    ${COMMON}
    ${PLACE}
    ${SKY}
    uniform vec3 uMoonLight;
    uniform float uDark;

    void main() {
        vec2 p = fromShore();
        // The front layer paints the river.
        gl_FragColor = vec4(0.0);
        if (p.y < -1.0) return;
        vec3 colour = skyAt(p);

        // Bigger than in real life, as every painter has done.
        float size = uScale * 0.0165;
        colour = mix(uSunColour * vec3(1.0, 0.98, 0.94) + 0.06, colour, smoothstep(size - 0.7, size + 0.7, length(p - uSun)));

        // Lit from where the sun really is, which is what gives the moon its shape.
        vec2 q = (p - uMoon) / (size * 0.92);
        float edge = 0.8 / size;
        float disc = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, length(q));
        if (disc > 0.0) {
            vec3 surface = vec3(q, sqrt(max(1.0 - dot(q, q), 0.0)));
            float day = smoothstep(-0.03, 0.07, dot(surface, uMoonLight));
            float seas = step(0.56, noise(q * 1.9 + 4.7)) * 0.1;
            vec3 moon = mix(colour, vec3(0.97, 0.94, 0.86) - seas, day * mix(0.62, 1.0, uDark));
            colour = mix(colour, moon, disc);
        }

        float share = presence(p.y);
        gl_FragColor = vec4(colour * share, share);
    }
`;

export const STARS_VERTEX = /* glsl */ `
    ${COMMON}
    ${SKY}
    /** Place among the stars, in radians, and brightness from 0 to 1. */
    attribute vec3 aStar;
    uniform float uSidereal;
    uniform float uLatitude;
    uniform float uStars;
    varying float vShine;

    void main() {
        float hour = uSidereal - aStar.x;
        float altitude = asin(sin(uLatitude) * sin(aStar.y) + cos(uLatitude) * cos(aStar.y) * cos(hour));
        float azimuth = atan(
            -cos(aStar.y) * sin(hour),
            sin(aStar.y) * cos(uLatitude) - cos(aStar.y) * cos(hour) * sin(uLatitude)
        );
        float aside = mod(azimuth - uCentre + 3.14159, 6.28318) - 3.14159;
        vec2 p = vec2(aside, tan(clamp(altitude, -0.1, 1.2))) * uScale;

        float twinkle = 0.75 + 0.25 * sin(uTime * (1.1 + fract(aStar.x * 91.0) * 1.7) + aStar.x * 400.0);
        // Near the horizon the air is thicker and swallows them.
        vShine = uStars * mix(0.45, 1.0, aStar.z) * twinkle * presence(p.y) * smoothstep(0.02, 0.16, altitude);
        gl_PointSize = mix(1.7, 4.6, aStar.z * aStar.z) * uPixelRatio;
        gl_Position = vec4(p.x / uSize.x * 2.0, (p.y + uRiver) / uSize.y * 2.0 - 1.0, 0.0, altitude < 0.0 ? -1.0 : 1.0);
    }
`;

export const STARS_FRAGMENT = /* glsl */ `
    varying float vShine;

    void main() {
        float shape = 1.0 - smoothstep(0.35, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(0.93, 0.95, 1.0), 1.0) * shape * vShine;
    }
`;

/** Real walls in real places. The picture wraps around you, so the edges don't stretch. */
export const CITY_VERTEX = /* glsl */ `
    ${COMMON}
    attribute vec3 aColour;
    attribute vec3 aNormal;
    /** Metres along the wall, how far away it is, whether it is glass, and a number for its building. */
    attribute vec4 aWall;
    attribute float aCrown;
    /** Metres the visitor has moved along the pier, and the turn that keeps the same tower in the middle. */
    uniform float uStep;
    uniform float uTurn;
    uniform float uTall;

    varying vec3 vColour;
    varying vec3 vNormal;
    varying vec3 vPlace;
    varying vec4 vWall;
    varying float vCrown;

    void main() {
        vec2 away = position.xy - vec2(0.0, uStep);
        float far = length(away);
        vColour = aColour;
        vNormal = aNormal;
        vPlace = vec3(away, position.z);
        vWall = aWall;
        vCrown = aCrown;

        float x = (atan(away.x, away.y) - uCentre - uTurn) * uScale;
        float y = (position.z - 5.0) / far * uScale;
        gl_Position = vec4(x / uSize.x * 2.0, y / uTall * 2.0 - 1.0, far / 5000.0 - 1.0, 1.0);
    }
`;

export const CITY_FRAGMENT = /* glsl */ `
    ${COMMON}
    uniform vec3 uShade;
    uniform vec3 uMiddle;
    uniform vec3 uLow;
    uniform vec3 uHaze;
    uniform float uHazeDensity;
    uniform vec3 uSunColour;
    uniform vec3 uSunDirection;
    uniform float uSunlight;
    uniform float uDark;
    uniform float uLit;
    uniform float uWindow;

    varying vec3 vColour;
    varying vec3 vNormal;
    varying vec3 vPlace;
    varying vec4 vWall;
    varying float vCrown;

    void main() {
        float glass = vWall.z;
        float seed = vWall.w;

        float facing = max(dot(vNormal, uSunDirection), 0.0);
        vec3 colour = vColour * (uShade * 1.12 + uSunColour * facing * uSunlight);

        // Glass shows you the sky, and now and then the sun.
        vec3 towardsUs = normalize(vec3(-vPlace.xy, 0.0));
        float flash = pow(max(dot(vNormal, normalize(towardsUs + uSunDirection)), 0.0), 30.0) * uSunlight;
        vec3 mirrored = mix(uLow, uMiddle, clamp(vPlace.z / 320.0, 0.0, 1.0)) * mix(0.62, 0.86, 0.5 + 0.5 * vNormal.x);
        colour = mix(colour, mirrored, glass * 0.42);
        colour += uSunColour * flash * mix(0.12, 0.85, glass);

        // Windows in a grid, or in long rows, or in narrow strips that run up the front, by building.
        // Further away one stands for several, so they never turn into noise.
        float style = hash(vec2(seed, 3.0));
        vec2 size = vec2(5.6, 7.8) * uWindow * max(vWall.y / 1500.0, 0.85);
        vec2 frame = vec2(0.21);
        if (style < 0.24) frame = vec2(0.07, 0.29);
        else if (style < 0.5) frame = vec2(0.29, 0.1);
        vec2 grid = vec2(vWall.x, vPlace.z) / size;
        vec2 pane = floor(grid);
        vec2 soft = fwidth(grid) * 0.55;
        vec2 inside = abs(fract(grid) - 0.5);
        vec2 open = 1.0 - smoothstep(0.5 - frame - soft, 0.5 - frame + soft, inside);
        float window = open.x * open.y;
        colour *= 1.0 - window * (1.0 - uDark) * mix(0.17, 0.07, glass);

        float haze = 1.0 - exp(-max(vWall.y - 900.0, 0.0) * uHazeDensity);
        // Streetlight gathers between the buildings.
        colour += vec3(1.0, 0.68, 0.38) * exp(-vPlace.z / 30.0) * uDark * 0.13;
        colour = mix(colour, uHaze, haze);

        // Some offices go home early, others stay late, and so do the floors inside them.
        float habit = mix(0.4, 1.5, hash(vec2(seed, 8.0))) * mix(0.3, 1.7, hash(vec2(pane.y, seed)));
        float on = step(hash(pane + seed * 17.0), uLit * habit);
        float kind = hash(pane.yx + seed * 5.0);
        vec3 lamp = kind < 0.72 ? vec3(1.0, 0.83, 0.53) : kind < 0.9 ? vec3(1.0, 0.94, 0.8) : vec3(0.74, 0.85, 1.0);
        lamp *= mix(0.6, 1.04, hash(pane + seed * 3.0));
        colour = mix(colour, lamp, window * on * smoothstep(0.05, 0.5, uDark) * (1.0 - haze * 0.72));
        colour = mix(colour, vec3(1.0, 0.9, 0.72), vCrown * uDark * 0.55 * (1.0 - haze * 0.6));

        gl_FragColor = vec4(colour, 1.0);
    }
`;

export const FRONT_FRAGMENT = /* glsl */ `
    ${COMMON}
    ${PLACE}
    ${SKY}
    uniform sampler2D uCity;
    uniform float uTall;
    uniform float uShallow;
    uniform vec3 uDeep;
    uniform vec3 uHaze;
    uniform vec3 uCloud;
    uniform vec3 uCloudShade;
    uniform float uLowCloud;
    uniform float uHighCloud;
    uniform float uDrift;
    uniform float uFog;
    uniform float uRain;
    uniform float uSnow;
    uniform float uWind;
    uniform float uDark;
    uniform vec2 uBeacon;
    uniform vec2 uFerry;
    uniform float uHeading;

    vec4 over(vec4 top, vec4 under) {
        return top + under * (1.0 - top.a);
    }

    /** Trees along the water, with a lamp every few steps. */
    vec4 shoreAt(vec2 p) {
        float tall = uScale * 0.0024;
        float trees = tall * (1.0 + 1.5 * noise(vec2(p.x * 0.17, 3.0)) + noise(vec2(p.x * 0.6, 9.0)));
        vec3 leaves = mix(vec3(0.25, 0.28, 0.24), uHaze, 0.22);
        vec3 colour = mix(leaves, vec3(0.03, 0.035, 0.06), uDark);
        float lamp = length(vec2((fract(p.x / 19.0) - 0.5) * 19.0, p.y - tall));
        colour = mix(colour, vec3(1.0, 0.83, 0.58), smoothstep(0.1, 0.5, uDark) * (1.0 - smoothstep(0.5, 1.5, lamp)));
        return vec4(colour, 1.0) * (1.0 - smoothstep(trees - 0.5, trees + 0.5, p.y));
    }

    vec4 cityAt(vec2 p) {
        if (p.y < 0.0 || p.y > uTall) return vec4(0.0);
        vec4 city = texture2D(uCity, vec2(p.x / uSize.x + 0.5, p.y / uTall));
        return p.y < uScale * 0.012 ? over(shoreAt(p), city) : city;
    }

    float billow(vec2 p) {
        const mat2 TURN = mat2(1.6, 1.2, -1.2, 1.6);
        float sum = 0.0;
        float size = 0.5;
        for (int i = 0; i < 5; i++) {
            sum += noise(p) * size;
            p = TURN * p + 7.3;
            size *= 0.48;
        }
        return sum / 0.937;
    }

    /** A crisp edge at any distance, like cut paper. */
    float cut(float edge, float value) {
        float soft = max(fwidth(value), 0.0005);
        return smoothstep(edge - soft, edge + soft, value);
    }

    /** Clouds lie on a flat layer overhead, so they shrink into lines towards the horizon. */
    vec4 cloudsAt(vec2 p) {
        float rise = max(p.y, 0.0) / uScale;
        float reach = 1.0 / max(rise + 0.02, 0.03);
        float azimuth = uCentre + p.x / uScale;
        vec2 place = vec2(sin(azimuth), cos(azimuth)) * reach;
        float sharp = smoothstep(0.012, 0.07, rise);
        vec4 clouds = vec4(0.0);

        if (uHighCloud > 0.02) {
            float thin = mix(0.5, billow(place * vec2(0.6, 0.2) + uDrift * 0.4), sharp);
            float edge = mix(0.78, 0.38, uHighCloud);
            float streaks = cut(edge, thin) + cut(edge + 0.09, thin) + cut(edge + 0.18, thin);
            clouds = vec4(mix(uMiddle, uCloud, 0.7), 1.0) * streaks * 0.24;
        }
        if (uLowCloud > 0.02) {
            float thick = mix(0.5, billow(place * 0.74 + vec2(uDrift, uDrift * 0.4)), sharp);
            float edge = mix(0.72, 0.16, uLowCloud);
            float depth = cut(edge + 0.06, thick) + cut(edge + 0.13, thick) + cut(edge + 0.22, thick);
            // A full lid of cloud is one soft grey, single clouds have a bright edge and a dark belly.
            vec3 colour = mix(uCloud, uCloudShade, depth / 3.0 * mix(1.0, 0.72, uLowCloud));
            clouds = over(vec4(colour, 1.0) * cut(edge, thick) * 0.96, clouds);
        }
        return clouds * presence(p.y);
    }

    float box(vec2 p, vec2 low, vec2 high) {
        vec2 edge = smoothstep(low - 0.5, low + 0.5, p) * (1.0 - smoothstep(high - 0.5, high + 0.5, p));
        return edge.x * edge.y;
    }

    /** The commuter boat, side on. Measured from the middle of its waterline. */
    vec4 ferryAt(vec2 p) {
        p.x *= uHeading;
        if (abs(p.x) > 36.0 || p.y < -1.0 || p.y > 24.0) return vec4(0.0);
        float bow = 27.0 + p.y * 0.75;
        float hull = box(p, vec2(-27.0, 0.0), vec2(bow, 6.5));
        float cabin = box(p, vec2(-23.0, 6.0), vec2(19.0 - (p.y - 6.0) * 0.5, 12.5));
        float deck = box(p, vec2(-19.0, 12.0), vec2(8.0, 13.2)) + box(p, vec2(1.0, 12.5), vec2(11.0 - (p.y - 12.5) * 0.6, 17.5));
        float mast = box(p, vec2(2.6, 17.0), vec2(3.6, 22.5));
        float shape = clamp(hull + cabin + deck + mast, 0.0, 1.0);

        vec3 white = mix(vec3(0.95, 0.96, 0.97), vec3(0.2, 0.23, 0.33), uDark * 0.85);
        vec3 colour = mix(white, mix(vec3(0.13, 0.23, 0.42), vec3(0.05, 0.07, 0.14), uDark), box(p, vec2(-40.0, -1.0), vec2(40.0, 3.6)));
        float panes = box(p, vec2(-21.0, 8.0), vec2(16.0, 10.8)) * step(0.28, fract(p.x / 4.6)) + box(p, vec2(5.0, 14.2), vec2(9.0, 16.3));
        colour = mix(colour, mix(vec3(0.27, 0.38, 0.5), vec3(1.0, 0.84, 0.55), smoothstep(0.1, 0.5, uDark)), clamp(panes, 0.0, 1.0));
        return vec4(colour, 1.0) * shape;
    }

    vec4 above(vec2 p) {
        vec4 city = cityAt(p);
        // Fog sits on the river and swallows the tops first.
        float swallowed = uFog * smoothstep(0.02, 0.2, p.y / uScale) * 0.96;
        city = mix(city, vec4(uHaze, 1.0) * city.a, swallowed);
        vec4 result = over(city, cloudsAt(p));

        float blink = smoothstep(0.55, 0.75, sin(uTime * 2.1) * 0.5 + 0.5) * uDark * (1.0 - swallowed);
        float lamp = length(p - uBeacon);
        return result + vec4(1.0, 0.25, 0.2, 0.0) * blink * (exp(-lamp * lamp * 0.22) + exp(-lamp * 0.32) * 0.3);
    }

    vec4 river(vec2 p) {
        float down = -p.y;
        float near = clamp(down / uRiver, 0.0, 1.0);

        // The river mirrors in flat strips, thicker as they come closer.
        float strip = floor(pow(down / 1.15, 0.74));
        float middle = 1.15 * pow(strip + 0.5, 1.3514);
        float chop = 0.7 + uWind * 0.05;
        float swing = sin(strip * 1.9 + uTime * 1.5) * 0.6 + sin(strip * 0.73 - uTime * 0.9);
        vec2 mirror = vec2(p.x + swing * (0.5 + near * 9.0) * chop, middle * 1.1);

        vec3 colour = skyAt(mirror);
        colour = mix(colour, mix(uCloud, uCloudShade, 0.45), uLowCloud * 0.55);
        float smear = 3.0 + near * 16.0;
        vec4 city = cityAt(mirror) * 0.4 + cityAt(mirror + vec2(swing * 0.7, smear)) * 0.34 + cityAt(mirror + vec2(-swing, smear * 2.4)) * 0.26;
        city.rgb = mix(city.rgb, uHaze * city.a, uFog * 0.8);
        colour = colour * (1.0 - city.a) + city.rgb * 0.94;

        // Far out you look across the water, close by you look down into it. The words stand on the dark part.
        float depth = smoothstep(0.0, 1.0, down / uShallow);
        colour = mix(colour, uDeep, 0.12 + 0.8 * depth);

        // Small waves catch whatever light there is, most of all under the sun and the moon.
        float width = 14.0 + (middle / uRiver) * 46.0;
        vec2 wave = vec2((p.x + strip * 13.7) / width, fract(pow(down / 1.15, 0.74)) - 0.5);
        float number = hash(vec2(floor(wave.x), strip));
        float turn = hash(vec2(strip, floor(wave.x)) + 7.0);
        wave.x = (fract(wave.x) - 0.5) * 2.3;
        float glint = step(0.78, number) * smoothstep(0.4, 1.0, sin(uTime * (0.7 + turn) + turn * 40.0));
        glint *= 1.0 - smoothstep(0.6, 1.0, wave.x * wave.x + abs(wave.y) * 3.0);
        float reach = 12.0 + down * 0.4;
        float path = uSunGlow * exp(-abs(p.x - uSun.x) / reach) + uMoonGlow * exp(-abs(p.x - uMoon.x) / reach) * 0.8;
        vec3 light = mix(uLow, vec3(1.0), 0.22);
        colour += (light - colour) * glint * mix(0.24 + 0.7 * clamp(path, 0.0, 1.0), 0.07 + 0.2 * clamp(path, 0.0, 1.0), depth);

        return vec4(colour, 1.0);
    }

    float drops(vec2 p, float layer) {
        p.x += p.y * (0.03 + uWind * 0.012);
        vec2 cell = vec2(11.0 + layer * 7.0, 120.0 + layer * 50.0);
        float column = floor(p.x / cell.x);
        p.y += uTime * (760.0 + layer * 240.0) + hash(vec2(column, layer)) * cell.y * 9.0;
        vec2 at = vec2(fract(p.x / cell.x), fract(p.y / cell.y));
        float on = step(hash(vec2(column, floor(p.y / cell.y) + layer * 31.0)), uRain * 0.7);
        float length_ = 0.1 + 0.12 * layer;
        return on * smoothstep(0.75, 0.2, abs(at.x - 0.5) * cell.x) * smoothstep(0.0, length_, at.y) * step(at.y, length_);
    }

    /** Rings where the rain lands. */
    float splashes(vec2 p) {
        vec2 size = vec2(46.0, 19.0);
        vec2 cell = floor(p / size);
        float age = uTime * 0.9 + hash(cell) * 9.0;
        vec2 seed = cell + floor(age) * 3.0;
        vec2 at = (fract(p / size) - 0.5) * size - (vec2(hash(seed), hash(seed + 5.0)) - 0.5) * size * 0.5;
        float edge = length(at * vec2(1.0, 2.9)) - fract(age) * 11.0;
        return (1.0 - smoothstep(0.4, 1.5, abs(edge))) * (1.0 - fract(age)) * step(hash(seed + 11.0), uRain * 0.8);
    }

    float flakes(vec2 p, float layer) {
        float size = 30.0 + layer * 16.0;
        p.y += uTime * (26.0 + layer * 17.0);
        p.x += sin(uTime * 0.6 + layer * 2.0 + p.y * 0.012) * 9.0 + uTime * uWind * (1.4 + layer);
        vec2 cell = floor(p / size);
        vec2 at = fract(p / size) - 0.5;
        vec2 spot = (vec2(hash(cell + layer * 7.0), hash(cell + 19.0 + layer * 7.0)) - 0.5) * 0.7;
        float radius = (0.8 + layer * 0.55) * mix(0.7, 1.2, hash(cell + 3.0)) / size;
        return step(hash(cell + 41.0), 0.35 + uSnow * 0.65) * (1.0 - smoothstep(radius * 0.7, radius * 1.3, length(at - spot)));
    }

    void main() {
        vec2 p = fromShore();
        vec4 picture = p.y >= 0.0 ? above(p) : river(p);

        vec2 boat = p - uFerry;
        if (boat.y < 0.0) {
            float swing = sin(floor(boat.y / 2.4) * 1.7 + uTime * 2.0) * 1.6;
            picture = over(ferryAt(vec2(boat.x + swing, -boat.y * 1.05)) * 0.34, picture);
        }
        picture = over(ferryAt(boat), picture);

        // Whatever falls is gone once it reaches the water, which also keeps it off the words.
        float share = p.y > 0.0 ? presence(p.y) : 1.0 - smoothstep(0.1, 0.95, -p.y / uShallow);
        if (uRain > 0.0) {
            if (p.y < 0.0) picture.rgb += (uLow - picture.rgb) * splashes(p) * mix(0.4, 0.13, smoothstep(0.0, 1.0, -p.y / uShallow));
            float wet = (drops(p, 0.0) * 0.5 + drops(p + 300.0, 1.0) * 0.75) * share;
            picture = over(vec4(mix(vec3(0.62, 0.7, 0.8), vec3(0.88, 0.92, 0.97), 1.0 - uDark), 1.0) * wet * 0.42, picture);
        }
        if (uSnow > 0.0) {
            float white = clamp(flakes(p, 0.0) * 0.6 + flakes(p + 90.0, 1.0) * 0.8 + flakes(p + 210.0, 2.0), 0.0, 1.0) * share;
            picture = over(vec4(vec3(0.97, 0.98, 1.0) * mix(1.0, 0.82, uDark), 1.0) * white * 0.92, picture);
        }
        gl_FragColor = picture;
    }
`;
