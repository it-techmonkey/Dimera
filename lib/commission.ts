import { legacyItems, priceMenu } from "./data";
import { formatAed } from "./payments";

/** The groups on the price menu. Commission can be set differently for each. */
export const categories = priceMenu.map((g) => ({ id: g.id, title: g.title }));

/** Which price-menu group a treatment belongs to. */
export const serviceCategory = (serviceId: string) =>
  priceMenu.find((g) => g.items.some((i) => i.id === serviceId))?.id ??
  legacyItems.find((i) => i.id === serviceId)?.group ??
  "";

/**
 * Reads a percentage someone typed ("30", "12.5"). Returns "30.00", or null
 * when it isn't between 0 and 100 with at most two decimals.
 */
export function parseRate(input: string): string | null {
  const text = input.replace(/%/g, "").replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  return n >= 0 && n <= 100 ? n.toFixed(2) : null;
}

/** "30.00" → "30%", "12.50" → "12.5%". */
export const formatRate = (rate: string | number) =>
  `${Number(rate).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;

/** What is still owed: "AED 270", or "AED 30 ahead" when more has been paid than earned. */
export const formatBalance = (balance: string) =>
  Number(balance) < 0 ? `${formatAed(Math.abs(Number(balance)))} ahead` : formatAed(balance);

export const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
