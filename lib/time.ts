/** The salon runs on Dubai time regardless of where the visitor is. */
const SALON_TZ = "Asia/Dubai";

/** Today's date at the salon, as YYYY-MM-DD. */
export const salonToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: SALON_TZ });

/** The current time at the salon, as HH:MM (24h). */
export const salonNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    timeZone: SALON_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

/** True when a slot on `date` has already started (only possible today). */
export const isPastSlot = (date: string, time: string) =>
  date === salonToday() && time <= salonNow();

/** "2026-10-21" → "Wednesday, 21 October". */
export const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });

/** True for a real YYYY-MM-DD calendar date (rejects 2030-99-99, 2030-02-31). */
export function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** "2026-10-31" + 1 → "2026-11-01". */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The Monday of the week containing `date`. */
export function weekStart(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** The current month at the salon, as YYYY-MM. */
export const salonMonth = () => salonToday().slice(0, 7);

/** A month from the URL, or the current one when it is missing or invalid. */
export function parseMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
    value >= "2000-01" &&
    value <= "2100-12"
    ? value
    : salonMonth();
}

/** First and last day of a YYYY-MM month. */
export function monthRange(month: string) {
  const first = `${month}-01`;
  const next = new Date(`${first}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { first, last: addDays(next.toISOString().slice(0, 10), -1) };
}

/** "2026-12" shifted by n months, as YYYY-MM. */
export function shiftMonth(month: string, n: number) {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

/** "2026-12" → "December 2026". */
export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });

/** "2026-10-21" → "Wed 21 Oct 2026". */
export const formatShortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`)
    .toLocaleDateString("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .replace(",", "");

/** An instant shown in salon time: "21 Oct 2026, 14:05". */
export const formatTimestamp = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: SALON_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
