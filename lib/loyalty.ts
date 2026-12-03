/**
 * The loyalty card: ten stamps, one for each completed visit. The 3rd, 6th and
 * 10th visit on a card earn a reward. After the 10th, a new card starts.
 * Change the numbers here and every screen follows.
 */
export const cardSize = 10;

export const rewards = [
  { at: 3, label: "15% off", short: "15%" },
  { at: 6, label: "30% off", short: "30%" },
  { at: 10, label: "Free service", short: "Free" },
] as const;

export type Reward = (typeof rewards)[number];

/** Which place on its card a visit takes: 1 to 10. */
export const positionOnCard = (visit: number) => ((visit - 1) % cardSize) + 1;

/** The reward for a visit (its number counting from the very first), if any. */
export const rewardForVisit = (visit: number): Reward | null =>
  rewards.find((r) => r.at === positionOnCard(visit)) ?? null;

/** "1st", "2nd", "3rd", "11th", "21st". */
export function ordinal(n: number) {
  const v = n % 100;
  const suffix = ["th", "st", "nd", "rd"][(v - 20) % 10] ?? ["th", "st", "nd", "rd"][v] ?? "th";
  return `${n}${suffix}`;
}

/** Where a customer stands, from how many visits they have completed. */
export function cardState(completed: number) {
  const done = Math.max(0, Math.floor(completed));
  const full = done > 0 && done % cardSize === 0;
  // A finished card stays on screen, fully stamped, until the next visit.
  const stamps = done === 0 ? 0 : full ? cardSize : done % cardSize;
  const cardNumber = Math.max(1, Math.ceil(done / cardSize));
  // Stamps on the card the next visit will go onto.
  const base = full ? 0 : stamps;
  const next = rewards.find((r) => r.at > base) ?? rewards[0];
  return {
    completed: done,
    stamps,
    cardNumber,
    full,
    earned: rewards.filter((r) => r.at <= stamps),
    /** The next reward, and how many visits away it is (1 = the very next visit). */
    next,
    visitsAway: next.at - base,
  };
}
