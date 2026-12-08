/**
 * Meta (Facebook) Pixel helpers. Browser-only: every call is a no-op on the
 * server, before the pixel has loaded, and on /admin (staff visits aren't counted).
 */
import { findTreatment, offerPrice } from "@/lib/data";

export const PIXEL_ID = "1901646164293929";

/** Set by the Google sign-in callback when an account is created, read once by
 * the pixel. Its value is the event ID (see metaEventId.signup). */
export const SIGNUP_COOKIE = "dm_meta_signup";

type Fbq = (...args: unknown[]) => void;

declare global {
  interface Window {
    fbq?: Fbq;
  }
}

export const isTrackedPath = (pathname: string) =>
  pathname !== "/admin" && !pathname.startsWith("/admin/");

export type StandardEvent =
  | "PageView"
  | "ViewContent"
  | "InitiateCheckout"
  | "Schedule"
  | "Lead"
  | "Contact"
  | "FindLocation"
  | "CompleteRegistration";

/**
 * IDs shared by the browser and server copies of an event (see lib/meta-capi.ts),
 * so Meta counts it once.
 */
export const metaEventId = {
  schedule: (reservationId: string) => `schedule-${reservationId}`,
  lead: (reservationId: string) => `lead-${reservationId}`,
  signup: (customerId: string) => `signup-${customerId}`,
};

/**
 * The events a saved booking request produces. The browser (BookingDrawer) and
 * the server (/api/reservations) both read this list, so each event has the
 * same name and the same ID on both sides: Meta only deduplicates on that pair.
 */
export const bookingEvents = (reservationId: string) =>
  [
    { name: "Schedule", id: metaEventId.schedule(reservationId) },
    { name: "Lead", id: metaEventId.lead(reservationId) },
  ] as const satisfies readonly { name: StandardEvent; id: string }[];

/** Event IDs already sent from this page, so none can go out twice. */
const sentEventIds = new Set<string>();

export function track(
  event: StandardEvent,
  params?: Record<string, unknown>,
  eventId?: string,
) {
  if (typeof window === "undefined" || !window.fbq) return;
  if (!isTrackedPath(window.location.pathname)) return;
  if (eventId) {
    const key = `${event}:${eventId}`;
    if (sentEventIds.has(key)) return;
    sentEventIds.add(key);
    window.fbq("track", event, params ?? {}, { eventID: eventId });
  } else if (params) window.fbq("track", event, params);
  else window.fbq("track", event);
}

/**
 * The parameters Meta expects for a treatment: what it is and what it costs
 * (in AED, after the launch offer). A price range counts at its lower end; a
 * price with no number ("Price on consultation") is sent without a value.
 */
export function serviceParams(serviceId: string) {
  const item = findTreatment(serviceId);
  if (!item) return { content_ids: [serviceId], content_type: "product" };
  const shown = offerPrice(item.price) ?? item.price;
  const amount = Number(shown.match(/\d+(?:\.\d+)?/)?.[0]);
  return {
    content_ids: [item.id],
    content_name: item.name,
    content_type: "product",
    ...(Number.isFinite(amount) ? { value: amount, currency: "AED" } : {}),
  };
}
