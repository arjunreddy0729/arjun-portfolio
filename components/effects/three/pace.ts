/** How long to watch before deciding anything, whichever comes first. */
const WATCH_FRAMES = 40;
const WATCH_SECONDS = 1.5;

/** Seconds for one frame. */
const SMOOTH = 1 / 60;
const TOO_SLOW = 1 / 42;

/** Fewer pixels than this looks worse than a slow picture. */
const FEWEST = 0.75;

/**
 * Lowers the pixel ratio when a computer can't keep up. Takes it back when the
 * pixels weren't the problem: when a phone is saving its battery, or when the
 * page was in the background. Call the function it returns on every frame.
 */
export function createPacer(ratio: () => number, setRatio: (ratio: number) => void) {
    let last = 0;
    let gaps: number[] = [];
    let total = 0;
    let wasSlow = false;
    let before: { pace: number; ratio: number } | null = null;
    let failures = 0;
    // The first moments say nothing, because everything is still loading.
    let rest = 2;

    return (now: number) => {
        const seconds = (now - last) / 1000;
        last = now;
        // A longer gap isn't slow, the picture was out of sight.
        if (failures > 1 || seconds > 1) return;

        gaps.push(seconds);
        total += seconds;
        if (gaps.length < WATCH_FRAMES && total < WATCH_SECONDS) return;
        // The middle one says more than the average, which a single long gap can spoil.
        const pace = gaps.sort((a, b) => a - b)[gaps.length >> 1];
        gaps = [];
        total = 0;

        if (before) {
            const pixelsLeft = (ratio() / before.ratio) ** 2;
            if (pace < before.pace * pixelsLeft * 0.5) {
                // Faster than fewer pixels can explain. The page was in the background and is back now.
                setRatio(before.ratio);
            } else if (pace > before.pace * 0.85) {
                // No difference, so something else sets the pace.
                setRatio(before.ratio);
                failures++;
                rest = 10;
            }
            before = null;
            wasSlow = false;
        } else if (rest > 0) {
            rest--;
        } else if (pace < TOO_SLOW || ratio() <= FEWEST) {
            wasSlow = false;
        } else if (!wasSlow) {
            // Once is a hiccup, twice in a row is a slow computer.
            wasSlow = true;
        } else {
            before = { pace, ratio: ratio() };
            setRatio(Math.max(FEWEST, ratio() * Math.max(0.5, Math.sqrt(SMOOTH / pace))));
        }
    };
}
