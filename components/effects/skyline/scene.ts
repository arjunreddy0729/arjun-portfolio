import * as THREE from "three";
import { createPacer } from "@/components/effects/three/pace";
import { createStage, damp, type Stage } from "@/components/effects/three/stage";
import { moonAt, siderealAngle, sunAt, type Direction, type Place } from "@/lib/sky";
import { isRain, isSnow, type Weather } from "@/lib/weather";
import { lookOf } from "./palette";
import {
    CITY_FRAGMENT,
    CITY_VERTEX,
    COVER_VERTEX,
    FRONT_FRAGMENT,
    SKY_FRAGMENT,
    STARS_FRAGMENT,
    STARS_VERTEX,
} from "./shaders";
import city from "./city.json";
import stars from "./stars.json";

/** The end of the pier at Exchange Place. The city was measured from here. */
export const PIER: Place = { latitude: 40.716, longitude: -74.0313 };

const RAD = Math.PI / 180;
/** The tip of One World Trade Center from the pier: direction, metres away, metres up. */
const TOWER = { azimuth: 102.27 * RAD, away: 1567, top: 541 };
/** Share of the sky the tallest tower may take up. */
const HEADROOM = 0.74;
/** Metres the view slides along the pier as the pointer moves. */
const SLIDE = 42;
/** Sharper than this costs a lot and shows nothing more. */
const MAX_PIXEL_RATIO = 2;

export type Moment = { time: number; hour: number; weather: Weather | null };

type SkylineOptions = {
    /** The moment to draw. Asked for on every frame. */
    moment: () => Moment;
    /** Pixels from the far shore to the bottom, and to the first words standing on the water. */
    shore: () => { river: number; open: number };
    onFirstFrame: () => void;
};

/** Reads the packed walls into triangles that know their colour, their direction and their size. */
function buildCity(): THREE.BufferGeometry {
    const palette = city.colours.map((code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16) / 255));
    const position: number[] = [];
    const colour: number[] = [];
    const normal: number[] = [];
    const wall: number[] = [];
    const crown: number[] = [];

    const add = (building: number, points: number[][], along: number[], isCrown = false) => {
        const [a, b, c] = points.map((p) => new THREE.Vector3(...p));
        const direction = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        // Every wall in the file faces the river, so its outside is the side towards us.
        if (direction.x * a.x + direction.y * a.y > 0) direction.negate();
        const away = points.reduce((sum, p) => sum + Math.hypot(p[0], p[1]), 0) / points.length;
        const [paint, glass] = [city.buildings[building * 2], city.buildings[building * 2 + 1]];
        for (const [i, point] of points.entries()) {
            position.push(...point);
            colour.push(...palette[paint]);
            normal.push(direction.x, direction.y, direction.z);
            wall.push(along[i], away, glass, building % 512);
            crown.push(isCrown ? 1 : 0);
        }
    };

    for (let i = 0; i < city.walls.length; i += 7) {
        const [building, ax, ay, bx, by, bottom, top] = city.walls.slice(i, i + 7);
        const length = Math.hypot(bx - ax, by - ay);
        const corners = [[ax, ay, bottom], [bx, by, bottom], [bx, by, top], [ax, ay, bottom], [bx, by, top], [ax, ay, top]];
        // Nothing but the mast of One World Trade Center starts this high up. It is lit at night.
        add(building, corners, [0, length, length, 0, length, 0], bottom > 400);
    }
    for (let i = 0; i < city.slopes.length; i += 10) {
        const [building, ...p] = city.slopes.slice(i, i + 10);
        const corners = [p.slice(0, 3), p.slice(3, 6), p.slice(6, 9)];
        const along = corners.map((c) => Math.hypot(c[0] - p[0], c[1] - p[1]));
        // Pointed roofs high above the street are the ones New York lights up at night.
        add(building, corners, along, Math.min(p[2], p[5], p[8]) > 120);
    }

    const geometry = new THREE.BufferGeometry();
    const set = (name: string, values: number[], size: number) =>
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    set("position", position, 3);
    set("aColour", colour, 3);
    set("aNormal", normal, 3);
    set("aWall", wall, 4);
    set("aCrown", crown, 1);
    return geometry;
}

function buildStars(): THREE.BufferGeometry {
    const values = new Float32Array(stars.length);
    for (let i = 0; i < stars.length; i += 3) {
        values[i] = (stars[i] / 10) * RAD;
        values[i + 1] = (stars[i + 1] / 10) * RAD;
        // Astronomers count backwards: the brightest star is -1.4, the faintest here 4.6.
        values[i + 2] = Math.min(1, Math.max(0, (46 - stars[i + 2]) / 46));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("aStar", new THREE.BufferAttribute(values, 3));
    // Three.js counts points by their position, even though the shader works it out from the star itself.
    geometry.setAttribute("position", new THREE.BufferAttribute(values, 3));
    return geometry;
}

/** One triangle, big enough to cover everything. */
function cover(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    return geometry;
}

/** The way to something in the sky: metres east, north and up. */
const vector = ({ azimuth, altitude }: Direction) =>
    new THREE.Vector3(
        Math.sin(azimuth * RAD) * Math.cos(altitude * RAD),
        Math.cos(azimuth * RAD) * Math.cos(altitude * RAD),
        Math.sin(altitude * RAD),
    );

/** Sunlight as someone looking straight at the moon would see it fall: right, up, towards you. */
function lightOnMoon(moon: Direction, sun: THREE.Vector3): THREE.Vector3 {
    const forward = vector(moon);
    const right = new THREE.Vector3(Math.cos(moon.azimuth * RAD), -Math.sin(moon.azimuth * RAD), 0);
    const up = right.clone().cross(forward);
    return new THREE.Vector3(sun.dot(right), sun.dot(up), -sun.dot(forward));
}

/**
 * Lower Manhattan from the Jersey City waterfront. The buildings are real 3D
 * walls; the sky, the river and the weather are painted around them.
 * Returns null when the browser can't draw it.
 */
export function createSkyline(canvas: HTMLCanvasElement, { moment, shore, onFirstFrame }: SkylineOptions) {
    const uniform = <T,>(value: T) => ({ value });
    const u = {
        uSize: uniform(new THREE.Vector2(1, 1)),
        uRiver: uniform(1),
        uShallow: uniform(1),
        uScale: uniform(1),
        uCentre: uniform(TOWER.azimuth),
        uPixelRatio: uniform(1),
        uTime: uniform(0),
        uZenith: uniform([0, 0, 0]),
        uMiddle: uniform([0, 0, 0]),
        uLow: uniform([0, 0, 0]),
        uDeep: uniform([0, 0, 0]),
        uShade: uniform([0, 0, 0]),
        uHaze: uniform([0, 0, 0]),
        uHazeDensity: uniform(0),
        uCloud: uniform([0, 0, 0]),
        uCloudShade: uniform([0, 0, 0]),
        uSun: uniform(new THREE.Vector2()),
        uSunColour: uniform([1, 1, 1]),
        uSunGlow: uniform(0),
        uSunlight: uniform(0),
        uSunDirection: uniform(new THREE.Vector3(0, 0, 1)),
        uMoon: uniform(new THREE.Vector2()),
        uMoonGlow: uniform(0),
        uMoonLight: uniform(new THREE.Vector3(0, 0, 1)),
        uDark: uniform(0),
        uLit: uniform(0),
        uWindow: uniform(1),
        uStars: uniform(0),
        uSidereal: uniform(0),
        uLatitude: uniform(PIER.latitude * RAD),
        uLowCloud: uniform(0),
        uHighCloud: uniform(0),
        uDrift: uniform(0),
        uFog: uniform(0),
        uRain: uniform(0),
        uSnow: uniform(0),
        uWind: uniform(0),
        uStep: uniform(0),
        uTurn: uniform(0),
        uTall: uniform(1),
        uCity: uniform<THREE.Texture | null>(null),
        uBeacon: uniform(new THREE.Vector2()),
        uFerry: uniform(new THREE.Vector2()),
        uHeading: uniform(1),
    };

    // Antialiasing only applies to the city, so only the city pays for it.
    const cityTarget = new THREE.WebGLRenderTarget(1, 1, { samples: 4 });
    u.uCity.value = cityTarget.texture;

    const paint = (vertexShader: string, fragmentShader: string, options: THREE.ShaderMaterialParameters = {}) =>
        new THREE.ShaderMaterial({
            uniforms: u,
            vertexShader,
            fragmentShader,
            transparent: true,
            premultipliedAlpha: true,
            depthTest: false,
            depthWrite: false,
            ...options,
        });

    const cityScene = new THREE.Scene();
    const cityMesh = new THREE.Mesh(
        buildCity(),
        paint(CITY_VERTEX, CITY_FRAGMENT, { transparent: false, depthTest: true, depthWrite: true, side: THREE.DoubleSide }),
    );
    cityMesh.frustumCulled = false;
    cityScene.add(cityMesh);

    let maxRatio = MAX_PIXEL_RATIO;
    const resize = (width: number, height: number) => {
        const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
        stage?.renderer.setPixelRatio(ratio);
        u.uPixelRatio.value = ratio;
        u.uSize.value.set(width, height);
        const { river, open } = shore();
        u.uRiver.value = river;
        u.uShallow.value = open;

        const sky = height - u.uRiver.value;
        const rise = (TOWER.top - 5) / TOWER.away;
        const scale = (sky * HEADROOM) / rise;
        u.uScale.value = scale;
        // Right of the middle, which leaves room for Midtown on the left. The still picture stands in the same place.
        u.uCentre.value = TOWER.azimuth - (width * 0.133 - 20) / scale;
        // About three pixels a window, on a phone as well.
        u.uWindow.value = Math.max(1, 3 / ((5.6 * scale) / 1500));

        u.uTall.value = Math.ceil(sky * HEADROOM + 4);
        cityTarget.setSize(Math.round(width * ratio), Math.round(u.uTall.value * ratio));
        drawn = null;
    };

    const placeInSky = ({ azimuth, altitude }: Direction, target: THREE.Vector2) => {
        const aside = ((azimuth * RAD - u.uCentre.value + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const up = Math.tan(Math.min(Math.max(altitude, -60), 80) * RAD);
        target.set(aside, up).multiplyScalar(u.uScale.value);
    };

    let drawn: Moment | null = null;
    const show = (now: Moment) => {
        if (drawn && drawn.time === now.time && drawn.weather === now.weather) return;
        drawn = now;

        const sun = sunAt(now.time, PIER);
        const moon = moonAt(now.time, PIER);
        const look = lookOf(sun, moon.altitude > 0, now.hour, now.weather);
        const { code = 0, precipitation = 0, wind = 2 } = now.weather ?? {};
        const sunlight = vector(sun);

        u.uZenith.value = look.zenith;
        u.uMiddle.value = look.middle;
        u.uLow.value = look.low;
        u.uDeep.value = look.water;
        u.uShade.value = look.shade;
        u.uHaze.value = look.haze;
        u.uHazeDensity.value = look.hazeDensity;
        u.uCloud.value = look.cloud;
        u.uCloudShade.value = look.cloudShade;
        u.uSunColour.value = look.sunColour;
        u.uSunGlow.value = look.sunGlow;
        u.uSunlight.value = look.sunlight;
        u.uSunDirection.value.copy(sunlight);
        u.uDark.value = look.dark;
        u.uLit.value = look.lit;
        u.uStars.value = look.stars;
        u.uLowCloud.value = look.lowCloud;
        u.uHighCloud.value = look.highCloud;
        u.uFog.value = look.fog;
        u.uRain.value = isRain(code) ? Math.min(1, 0.3 + precipitation / 5) : 0;
        u.uSnow.value = isSnow(code) ? Math.min(1, 0.25 + precipitation / 2) : 0;
        u.uWind.value = Math.min(wind, 16);
        u.uSidereal.value = siderealAngle(now.time, PIER) * RAD;
        u.uMoonGlow.value = look.dark * (1 - look.lowCloud) * Math.min(1, Math.max(0, moon.altitude / 4));
        u.uMoonLight.value.copy(lightOnMoon(moon, sunlight));
        placeInSky(sun, u.uSun.value);
        placeInSky(moon, u.uMoon.value);
    };

    let pointer = 0;
    const onPointerMove = (event: PointerEvent) => {
        if (event.pointerType === "mouse") pointer = (event.clientX / window.innerWidth) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let frames = 0;
    let isBroken = false;
    const keepPace = createPacer(
        () => u.uPixelRatio.value,
        (ratio) => {
            maxRatio = ratio;
            resize(u.uSize.value.x, u.uSize.value.y);
        },
    );

    let stage: Stage | null = null;
    stage = createStage(canvas, {
        maxDpr: MAX_PIXEL_RATIO,
        maxFps: 60,
        needsGraphicsChip: true,
        onResize: resize,
        onFrame: ({ dt, elapsed, reducedMotion }) => {
            // The first picture is only shown once it has been drawn, and only if it worked.
            if (++frames === 2 && !isBroken) onFirstFrame();
            keepPace(performance.now());
            show(moment());
            u.uTime.value = reducedMotion ? 0 : elapsed;
            // Clouds cross the sky with the clock, so they race when the day is played back.
            u.uDrift.value = ((drawn?.time ?? 0) / 3_600_000) % 5000 * 0.55 + u.uTime.value * 0.004;

            u.uStep.value = reducedMotion ? 0 : damp(u.uStep.value, pointer * SLIDE, 2.5, dt);
            const east = Math.sin(TOWER.azimuth) * TOWER.away;
            const north = Math.cos(TOWER.azimuth) * TOWER.away - u.uStep.value;
            u.uTurn.value = Math.atan2(east, north) - TOWER.azimuth;
            u.uBeacon.value.set(
                (TOWER.azimuth - u.uCentre.value) * u.uScale.value,
                ((TOWER.top - 5) / Math.hypot(east, north)) * u.uScale.value,
            );

            // The boat crosses, waits out of sight, and comes back the other way.
            const reach = u.uSize.value.x / 2 + 60;
            const trip = u.uTime.value / ((reach * 2) / 15) + 0.36;
            const isReturning = Math.floor(trip) % 2 === 1;
            u.uHeading.value = isReturning ? 1 : -1;
            u.uFerry.value.set((isReturning ? -1 : 1) * reach * (1 - (trip % 1) * 2), -Math.min(34, u.uRiver.value * 0.13));

            const { renderer, camera } = stage!;
            renderer.setRenderTarget(cityTarget);
            renderer.clear();
            renderer.render(cityScene, camera);
            renderer.setRenderTarget(null);
        },
    });

    if (!stage) {
        window.removeEventListener("pointermove", onPointerMove);
        return null;
    }
    stage.renderer.debug.onShaderError = () => { isBroken = true; };

    const sky = new THREE.Mesh(cover(), paint(COVER_VERTEX, SKY_FRAGMENT));
    const night = new THREE.Points(buildStars(), paint(STARS_VERTEX, STARS_FRAGMENT));
    const front = new THREE.Mesh(cover(), paint(COVER_VERTEX, FRONT_FRAGMENT));
    [sky, night, front].forEach((layer, order) => {
        layer.frustumCulled = false;
        layer.renderOrder = order;
        stage.scene.add(layer);
    });

    return {
        dispose() {
            window.removeEventListener("pointermove", onPointerMove);
            cityMesh.geometry.dispose();
            cityMesh.material.dispose();
            cityTarget.dispose();
            stage.dispose();
        },
    };
}
