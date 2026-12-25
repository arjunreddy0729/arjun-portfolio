const MINUTE = 60_000;

const wallClock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

const spoken = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
});

/** "7:42 AM", as clocks in Jersey City show it, wherever the visitor is. */
export const clockTime = (time: number) => spoken.format(time);

/** Minutes since midnight in Jersey City. */
export function minutesIntoDay(time: number): number {
    const [hours, minutes] = wallClock.format(time).split(":").map(Number);
    return hours * 60 + minutes;
}

/** The last midnight in Jersey City. */
export const startOfDay = (time: number) => time - (time % MINUTE) - minutesIntoDay(time) * MINUTE;
