/**
 * Builds the city and the stars behind the live view in the contact section.
 *
 *   node scripts/build-skyline.mjs
 *
 * Takes the outline and height of every building in Lower Manhattan (and the
 * tall ones behind it) from OpenStreetMap, stands at the end of the pier at
 * Exchange Place in Jersey City, and keeps only the walls you can see from
 * there. Run it again when the skyline changes.
 *
 * Map data © OpenStreetMap contributors, available under the Open Database License.
 * Star positions from the Hipparcos catalogue (ESA, 1997).
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = "components/effects/skyline";
const CACHE = join(tmpdir(), "skyline-map-data");
const MAP_SERVER = "https://overpass-api.de/api/interpreter";
const STAR_SERVER = "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv";

/** The end of the pier at J. Owen Grundy Park, and the height of someone standing on it. */
const PIER = { latitude: 40.716, longitude: -74.0313 };
const EYE = 5;
/** Metres in one degree, this far north. */
const METRES = { longitude: 84512, latitude: 111049 };

/** The view may slide this far along the pier, so keep what comes into sight on the way. */
const SWAY = 45;
/** The part of the horizon to look at, in degrees from north. */
const LOOK = { from: 15, to: 178 };
/** How finely to look, in pixels for one radian, and how many of them make a wall worth keeping. */
const DETAIL = 1200;
const WORTH_KEEPING = 6;

/** Mapped as building sites, but already at full height. The rest of the sites are left out. */
const TOPPED_OUT = ["Link Apartments 8 Carlisle", "45 Park Place"];

/* ------------------------------------------------------------- map data */

const outlines = (key, filter, area) => `way["${key}"]${filter}(${area});relation["${key}"]${filter}(${area});`;
const everything = (area, filter = "") => outlines("building", filter, area) + outlines("building:part", filter, area);

const QUERIES = {
    lower: everything("40.6990,-74.0205,40.7345,-73.9720"),
    midtown: everything("40.7345,-74.0120,40.7900,-73.9550", '["height"~"^[1-9][0-9][0-9]"]'),
    brooklyn: everything("40.6550,-74.0300,40.7000,-73.9750", '["height"~"^([2-9][0-9]|[1-9][0-9][0-9])"]'),
    // The Empire State Building steps in on its way up, below the height the Midtown query starts at.
    icons: outlines("building:part", "", "around:140,40.74844,-73.98566"),
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Both servers are free and shared, so an answer is kept for a week before asking again. */
async function ask(name, url, options = {}) {
    const file = join(CACHE, name);
    const isFresh = existsSync(file) && Date.now() - statSync(file).mtimeMs < WEEK;
    if (!isFresh) {
        const response = await fetch(url, { ...options, headers: { ...options.headers, "user-agent": "skyline-script/1.0" } });
        if (!response.ok) throw new Error(`${new URL(url).host} is busy (${response.status}). Try again in a minute.`);
        mkdirSync(CACHE, { recursive: true });
        writeFileSync(file, await response.text());
    }
    return readFileSync(file, "utf8");
}

async function mapData(name) {
    const answer = await ask(`${name}.json`, MAP_SERVER, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(`[out:json][timeout:90];(${QUERIES[name]});out geom;`)}`,
    });
    return JSON.parse(answer).elements;
}

/** Every star you could see on a clear night: where it is, and how bright. In tenths, to keep the file small. */
async function starData() {
    const query = "-source=I/239/hip_main&-out=RAICRS,DEICRS,Vmag&Vmag=<4.6&DEICRS=-42..68&-out.max=3000";
    const table = await ask("stars.tsv", `${STAR_SERVER}?${query}`);
    return table
        .split("\n")
        .map((line) => line.split("\t").map(Number))
        .filter((row) => row.length === 3 && row.every((value) => Number.isFinite(value)))
        .sort((a, b) => a[2] - b[2])
        .flatMap((row) => row.map((value) => Math.round(value * 10)));
}

/* --------------------------------------------------------------- shapes */

/** Metres east and north of the pier. */
const toMetres = ({ lat, lon }) => [
    (lon - PIER.longitude) * METRES.longitude,
    (lat - PIER.latitude) * METRES.latitude,
];

function metres(text) {
    if (text == null) return NaN;
    const feet = /^([\d.]+)\s*(?:'|ft)/.exec(text);
    return feet ? parseFloat(feet[1]) * 0.3048 : parseFloat(text);
}

function measure(ring) {
    let double = 0, x = 0, y = 0;
    ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        const cross = p[0] * q[1] - q[0] * p[1];
        double += cross;
        x += (p[0] + q[0]) * cross;
        y += (p[1] + q[1]) * cross;
    });
    return { area: double / 2, centre: double ? [x / (3 * double), y / (3 * double)] : ring[0] };
}

function contains(ring, [x, y]) {
    let inside = false;
    ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) inside = !inside;
    });
    return inside;
}

/** Outer edges of a mapped shape. Big ones arrive as several open lines that have to be joined up. */
function ringsOf(element) {
    if (element.type === "way") return element.geometry?.length > 3 ? [element.geometry.map(toMetres)] : [];

    const lines = (element.members ?? [])
        .filter((m) => m.type === "way" && m.geometry && !["inner", "part"].includes(m.role))
        .map((m) => m.geometry.map(toMetres));
    const touch = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
    const rings = [];

    while (lines.length) {
        let ring = lines.shift();
        for (let i = 0; i < lines.length && !touch(ring[0], ring.at(-1)); i++) {
            const line = lines[i];
            if (touch(ring.at(-1), line.at(-1))) line.reverse();
            else if (!touch(ring.at(-1), line[0])) continue;
            ring = ring.concat(line.slice(1));
            lines.splice(i, 1);
            i = -1;
        }
        if (ring.length > 3) rings.push(ring);
    }
    return rings;
}

const NAMED = { beige: "#d9cdb0", white: "#e8e6e0", black: "#34383f", gray: "#8b8d90", grey: "#8b8d90", silver: "#b4b8bc", brown: "#86654d", tan: "#c4a882", red: "#99594c", yellow: "#cdb988" };
/** For the buildings nobody has given a colour yet: limestone, brick and concrete, or glass if it's a new tower. */
const USUAL = ["#bdb09a", "#a48f7c", "#94969a", "#c9beaa", "#9b7763"];
const TOWER = ["#8596a6", "#8d9aa3", "#9aa0a6"];

/**
 * Colours on the map are people's best guesses, and louder than the city is.
 * Pink always turns out to be brick, and purple is glass with sky in it. Rounded, because nobody can tell 200
 * shades of beige apart from across a river.
 */
function calm(colour) {
    let [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
    if (r > b && b > g) [g, b] = [b, g];
    if (b > r) g = Math.max(g, (r + b) / 2);
    const grey = 0.3 * r + 0.59 * g + 0.11 * b;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const strength = Math.min(0.72, 46 / (spread || 1));
    const rounded = [r, g, b].map((value) => Math.min(255, Math.round((grey + (value - grey) * strength) / 8) * 8));
    return `#${rounded.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function colourOf({ tags }) {
    const own = tags["building:colour"]?.toLowerCase() ?? "";
    return /^#[\da-f]{6}$/.test(own) ? own : NAMED[own];
}

function buildingsFrom(elements) {
    const all = [];
    const seen = new Set();

    for (const { tags, ...element } of elements) {
        const id = `${element.type}${element.id}`;
        if (!tags || seen.has(id) || tags.location === "underground") continue;
        seen.add(id);

        const isPart = (tags["building:part"] ?? "no") !== "no";
        const isSite = tags.building === "construction" && !TOPPED_OUT.includes(tags.name);
        if (isSite || (!isPart && (tags.building ?? "no") === "no")) continue;

        const top = metres(tags.height) || parseFloat(tags["building:levels"]) * 3.6;
        const bottom = metres(tags.min_height) || (parseFloat(tags["building:min_level"]) || 0) * 3.6;
        if (!(top > bottom)) continue;

        for (const closed of ringsOf(element)) {
            const ring = closed.slice(0, -1);
            const { area, centre } = measure(ring);
            if (Math.abs(area) < 4) continue;
            // Every outline runs the same way round, so every wall knows which side is outside.
            if (area < 0) ring.reverse();
            all.push({ id: element.id, isPart, tags, top, bottom, ring, centre, area: Math.abs(area) });
        }
    }

    // A tower mapped in steps has an outline and parts. Draw the parts, or it would be one big block.
    const parts = all.filter((b) => b.isPart);
    return all.filter((building) => {
        if (building.isPart) return true;
        const own = parts.filter(
            (p) =>
                Math.abs(p.centre[0] - building.centre[0]) < 200 &&
                Math.abs(p.centre[1] - building.centre[1]) < 200 &&
                contains(building.ring, p.centre),
        );
        for (const part of own) part.outline = building;
        const covered = own.filter((p) => p.bottom < 1).reduce((sum, p) => sum + p.area, 0);
        if (covered > building.area * 0.35) return false;
        const raised = own.filter((p) => p.bottom >= 1).map((p) => p.bottom);
        if (raised.length) building.top = Math.min(building.top, ...raised);
        return true;
    });
}

/* ---------------------------------------------------------------- walls */

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const POINTED = ["pyramidal", "cone", "hipped"];
const ROUNDED = ["dome", "onion", "round"];

/**
 * The faces of a building that look towards the river. An upright wall is two
 * corners, a bottom and a top. Everything that leans is cut into triangles.
 */
function facesOf(building) {
    const { ring, centre, area, tags, bottom, top } = building;
    const shape = tags["roof:shape"] ?? "flat";
    const walls = [];
    const slopes = [];
    const facesUs = ([ax, ay], [bx, by]) => (by - ay) * (ax + bx) - (bx - ax) * (ay + by) < 0;

    let rise = metres(tags["roof:height"]) || (parseFloat(tags["roof:levels"]) || 0) * 3.5;
    if (!rise && [...POINTED, ...ROUNDED].includes(shape)) rise = Math.sqrt(area) / 2;
    rise = Math.min(rise || 0, top - bottom);
    const eaves = top - rise;

    if (shape === "skillion" && rise > 1) {
        // A roof that leans one way. The long triangles of One World Trade Center are mapped like this.
        const facing = tags["roof:direction"] ?? "0";
        const angle = (isNaN(facing) ? COMPASS.indexOf(facing) * 22.5 : +facing) * (Math.PI / 180);
        const along = ring.map(([x, y]) => x * Math.sin(angle) + y * Math.cos(angle));
        const [low, high] = [Math.max(...along), Math.min(...along)];
        const heights = along.map((a) => eaves + rise * ((low - a) / (low - high || 1)));
        ring.forEach((p, i) => {
            const j = (i + 1) % ring.length;
            const q = ring[j];
            if (!facesUs(p, q)) return;
            const [hp, hq] = [heights[i], heights[j]];
            if (Math.min(hp, hq) > bottom + 1) walls.push([p, q, bottom, Math.min(hp, hq)]);
            const start = Math.max(bottom, Math.min(hp, hq));
            if (Math.abs(hp - hq) > 1) slopes.push([[...p, start], [...q, start], hp > hq ? [...p, hp] : [...q, hq]]);
        });
        if (Math.sin(angle) * centre[0] + Math.cos(angle) * centre[1] < 0) {
            for (let i = 1; i < ring.length - 1; i++) {
                slopes.push([[...ring[0], heights[0]], [...ring[i], heights[i]], [...ring[i + 1], heights[i + 1]]]);
            }
        }
        return { walls, slopes };
    }

    const pointed = POINTED.includes(shape) && rise > 1;
    const rounded = ROUNDED.includes(shape) && rise > 1;
    const shrink = (p, k) => [centre[0] + (p[0] - centre[0]) * k, centre[1] + (p[1] - centre[1]) * k];

    ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        if (!facesUs(p, q) || Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.4) return;
        const wallTop = pointed || rounded ? eaves : top;
        if (wallTop - bottom > 0.3) walls.push([p, q, bottom, wallTop]);
        if (pointed) slopes.push([[...p, eaves], [...q, eaves], [...centre, top]]);
        if (!rounded) return;
        const STEPS = 4;
        for (let s = 0; s < STEPS; s++) {
            const [a, b] = [s, s + 1].map((k) => (k / STEPS) * (Math.PI / 2));
            const [ka, kb] = [Math.cos(a), Math.cos(b)];
            const [za, zb] = [eaves + rise * Math.sin(a), eaves + rise * Math.sin(b)];
            const [pa, qa, pb, qb] = [shrink(p, ka), shrink(q, ka), shrink(p, kb), shrink(q, kb)];
            slopes.push([[...pa, za], [...qa, za], [...qb, zb]]);
            if (s < STEPS - 1) slopes.push([[...pa, za], [...qb, zb], [...pb, zb]]);
        }
    });
    return { walls, slopes };
}

/* ----------------------------------------------------- what can be seen */

/** Paints every face from the pier, nearest on top, and counts what is left of each one. */
function visibleFrom(offset, triangles) {
    const start = (LOOK.from * Math.PI) / 180;
    const width = Math.ceil((((LOOK.to - LOOK.from) * Math.PI) / 180) * DETAIL);
    const height = Math.ceil(0.36 * DETAIL);
    const depth = new Float32Array(width * height).fill(Infinity);
    const owner = new Int32Array(width * height).fill(-1);

    const project = ([x, y, z]) => {
        const far = Math.hypot(x, y - offset);
        return [(Math.atan2(x, y - offset) - start) * DETAIL, ((z - EYE) / far) * DETAIL, far];
    };

    for (const { face, points } of triangles) {
        const [a, b, c] = points.map(project);
        const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        if (Math.abs(det) < 1e-9) continue;
        const [x0, x1] = [Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])))];
        const [y0, y1] = [Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])))];
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const u = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / det;
                const v = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / det;
                if (u < 0 || v < 0 || u + v > 1) continue;
                const far = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
                const cell = y * width + x;
                if (far < depth[cell]) {
                    depth[cell] = far;
                    owner[cell] = face;
                }
            }
        }
    }

    const counts = new Map();
    for (const face of owner) if (face >= 0) counts.set(face, (counts.get(face) ?? 0) + 1);
    return counts;
}

/* ------------------------------------------------------------ put together */

const elements = [];
for (const name of Object.keys(QUERIES)) elements.push(...(await mapData(name)));

const faces = [];
for (const building of buildingsFrom(elements)) {
    const { walls, slopes } = facesOf(building);
    const owner = building.outline ?? building;
    const guesses = owner.top > 180 ? TOWER : USUAL;
    const colour = calm(colourOf(building) ?? colourOf(owner) ?? guesses[owner.id % guesses.length]);
    const glass = [building, owner].some((b) => b.tags["building:material"] === "glass") ? 1 : 0;
    const paint = `${owner.id} ${colour} ${glass}`;
    for (const [p, q, bottom, top] of walls) faces.push({ paint, wall: [...p, ...q, bottom, top], points: [[...p, bottom], [...q, bottom], [...q, top], [...p, top]] });
    for (const slope of slopes) faces.push({ paint, slope: slope.flat(), points: slope });
}

const triangles = faces.flatMap(({ points }, face) =>
    points.length === 4
        ? [{ face, points: points.slice(0, 3) }, { face, points: [points[0], points[2], points[3]] }]
        : [{ face, points }],
);
const looks = [-SWAY, 0, SWAY].map((offset) => visibleFrom(offset, triangles));
const kept = faces
    .filter((_, i) => looks.some((counts) => (counts.get(i) ?? 0) >= WORTH_KEEPING))
    .sort((a, b) => Math.hypot(...a.points[0].slice(0, 2)) - Math.hypot(...b.points[0].slice(0, 2)));

/** Every wall points at its building, and every building knows its colour and whether it is made of glass. */
const paints = [...new Set(kept.map((f) => f.paint))];
const colours = [...new Set(paints.map((paint) => paint.split(" ")[1]))];
const flatten = (kind) => kept.filter((f) => f[kind]).flatMap((f) => [paints.indexOf(f.paint), ...f[kind].map(Math.round)]);
const city = {
    source: "© OpenStreetMap contributors, ODbL 1.0",
    colours,
    buildings: paints.map((paint) => paint.split(" ")).flatMap(([, colour, glass]) => [colours.indexOf(colour), +glass]),
    walls: flatten("wall"),
    slopes: flatten("slope"),
};

/**
 * The same skyline as one flat shape, for browsers that can't draw the real
 * one. As tall as One World Trade Center: 300 is its tip.
 */
function outline() {
    const scale = 300 / ((541 - EYE) / 1567);
    const start = (LOOK.from * Math.PI) / 180;
    const heights = new Array(Math.ceil((((LOOK.to - LOOK.from) * Math.PI) / 180) * scale)).fill(0);
    for (const { points } of kept) {
        const corners = points.map(([x, y, z]) => [(Math.atan2(x, y) - start) * scale, ((z - EYE) / Math.hypot(x, y)) * scale]);
        corners.forEach((a, i) => {
            const b = corners[(i + 1) % corners.length];
            const [left, right] = a[0] < b[0] ? [a, b] : [b, a];
            for (let x = Math.max(0, Math.floor(left[0])); x <= Math.min(heights.length - 1, right[0]); x++) {
                const t = Math.min(1, Math.max(0, (x - left[0]) / (right[0] - left[0] || 1)));
                heights[x] = Math.max(heights[x], Math.round(left[1] + (right[1] - left[1]) * t));
            }
        });
    }
    const steps = heights.map((h, x) => (h === heights[x - 1] ? "" : `H${x}V${300 - h}`)).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${heights.length} 300" preserveAspectRatio="none"><path fill="#1a1c3f" d="M0 300${steps}H${heights.length}V300z"/></svg>`;
}

const stars = await starData();
writeFileSync(join(OUT, "city.json"), `${JSON.stringify(city)}\n`);
writeFileSync(join(OUT, "stars.json"), `${JSON.stringify(stars)}\n`);
writeFileSync(join(OUT, "outline.svg"), `${outline()}\n`);
console.log(`${kept.length} of ${faces.length} walls can be seen, on ${paints.length} buildings in ${colours.length} colours, under ${stars.length / 3} stars`);
