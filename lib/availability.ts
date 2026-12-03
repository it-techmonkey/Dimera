import { salonCloses } from "./data";

/** How many days ahead customers can book. */
export const bookingWindowDays = 365;

export const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** Minutes since midnight as HH:MM. A visit past midnight wraps: 1510 → "01:10". */
export const fromMinutes = (minutes: number) => {
  const m = minutes % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** True when a visit starting at `time` would run past closing time. */
export const runsPastClosing = (time: string, minutes: number) =>
  toMinutes(time) + minutes > toMinutes(salonCloses);

/** One booking's claim on the day, in minutes since midnight. */
export type Block = { id?: string; stylist: string; start: number; end: number };

const overlaps = (a: Block, b: Block) => a.start < b.end && b.start < a.end;

/**
 * The "no preference" visits that nobody is free to do. Counting busy artisans
 * isn't enough: one person must be free for the whole visit, not a different
 * person for each part of it.
 *
 * Takes the visits in start order, keeping every way the visits under way could
 * be shared out. With a handful of artisans that is never more than a few
 * dozen, however full the day. A visit that fits none of them is set aside.
 */
function unstaffedVisits(blocks: Block[], artisans: string[]): Block[] {
  const named = artisans.map((id) => blocks.filter((b) => b.stylist === id));
  const flexible = blocks
    .filter((b) => !artisans.includes(b.stylist))
    .sort((a, b) => a.start - b.start);

  const unstaffed: Block[] = [];
  // Each option is when every artisan finishes their current flexible visit.
  let options = [artisans.map(() => 0)];
  for (const visit of flexible) {
    const next = new Map<string, number[]>();
    for (const option of options) {
      // Anyone who has finished by now is simply free.
      const now = option.map((until) => (until <= visit.start ? 0 : until));
      now.forEach((until, i) => {
        if (until > 0 || named[i].some((b) => overlaps(b, visit))) return;
        const choice = now.with(i, visit.end);
        next.set(choice.join(), choice);
      });
    }
    if (next.size > 0) options = [...next.values()];
    else unstaffed.push(visit);
  }
  return unstaffed;
}

export type SlotCheck = {
  /** The slot can be booked. */
  ok: boolean;
  /** Overlapping bookings for the same artisan. */
  clashes: Block[];
  /** The artisan has nothing overlapping, but is needed for another booking. */
  full: boolean;
};

/**
 * Can `stylist` take [start, end)? A named artisan must have nothing
 * overlapping, and the booking must not leave a "no preference" visit with
 * nobody to do it. Visits that already have nobody, because the salon chose to
 * overbook, are left out so the rest of the day stays bookable.
 */
export function checkSlot(
  blocks: Block[],
  stylist: string,
  start: number,
  end: number,
  artisans: string[],
): SlotCheck {
  const visit: Block = { stylist, start, end };
  const clashes = artisans.includes(stylist)
    ? blocks.filter((b) => b.stylist === stylist && overlaps(b, visit))
    : [];
  const overbooked = new Set(unstaffedVisits(blocks, artisans));
  const staffed = blocks.filter((b) => !overbooked.has(b));
  const full =
    clashes.length === 0 &&
    unstaffedVisits([...staffed, visit], artisans).length > 0;
  return { ok: clashes.length === 0 && !full, clashes, full };
}

/** The artisans who could take [start, end). Empty when nobody can. */
export const freeArtisans = (
  blocks: Block[],
  start: number,
  end: number,
  artisans: string[],
) => artisans.filter((id) => checkSlot(blocks, id, start, end, artisans).ok);
