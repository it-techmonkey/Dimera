import { findTreatment, formatPrice, launchOffer, offerPrice } from "./data";
import { salonNow, salonToday } from "./time";

export const paymentMethods = [
  "cash",
  "card",
  "bank_transfer",
  "other",
  "waived",
] as const;

export type PaymentMethod = (typeof paymentMethods)[number];

export const methodLabels: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  other: "Other",
  waived: "No charge",
};

export const isMethod = (value: unknown): value is PaymentMethod =>
  paymentMethods.includes(value as PaymentMethod);

/** Statuses a payment can be recorded against. */
export const canTakePayment = (status: string) =>
  status === "confirmed" || status === "completed" || status === "no_show";

/** "150.00" → "AED 150", "1250.5" → "AED 1,250.50". */
export function formatAed(amount: string | number | null | undefined) {
  const n = Number(amount ?? 0);
  const whole = Number.isInteger(n);
  return `AED ${n.toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Reads an amount someone typed: "150", "1,250.50", "AED 90". Returns it as
 * "150.00", or null when it isn't a sensible amount (negative, too many
 * decimals, nonsense, or beyond 100,000).
 */
export function parseAmount(input: string): string | null {
  const text = input.replace(/aed/gi, "").replace(/[\s,]/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) return null;
  const n = Number(text);
  return n >= 0 && n <= 100_000 ? n.toFixed(2) : null;
}

/** What the price list says, and the amount to suggest when it is a single price. */
export function listPrice(serviceId: string) {
  const price = findTreatment(serviceId)?.price;
  if (!price) return { suggested: "", hint: null as string | null };
  const offer = offerPrice(price);
  return {
    // What to charge: the launch-offer price while the offer runs.
    suggested: /^\d+$/.test(price) ? (offer ?? price) : "",
    hint: offer
      ? `Launch offer price: ${formatPrice(offer)} (${launchOffer.percent}% off ${formatPrice(price)})`
      : `List price: ${formatPrice(price)}`,
  };
}

/** True once a visit's start time has passed (salon time). */
export const visitHasHappened = (date: string, time: string) => {
  const today = salonToday();
  return date < today || (date === today && time <= salonNow());
};

/** A visit that took place, with no payment recorded yet. */
export const isAwaitingPayment = (b: {
  status: string;
  payment_amount: string | null;
  appointment_date: string;
  appointment_time: string;
}) =>
  (b.status === "confirmed" || b.status === "completed") &&
  b.payment_amount === null &&
  visitHasHappened(b.appointment_date, b.appointment_time);
