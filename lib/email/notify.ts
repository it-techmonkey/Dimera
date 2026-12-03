import "server-only";
import { getSql } from "@/lib/db";
import type { Booking, Status } from "@/lib/bookings";
import { isPastSlot, salonToday } from "@/lib/time";
import { getRoster } from "@/lib/staff";
import { sendEmail, type SendResult } from "./send";
import {
  customerEmail,
  salonAlertEmail,
  type EmailKind,
} from "./templates";

export type { EmailKind } from "./templates";

const kindNames: Record<EmailKind, string> = {
  received: "request received email",
  confirmed: "confirmation email",
  declined: "decline email",
  cancelled: "cancellation email",
  rescheduled: "new details email",
  reminder: "reminder email",
};

/** Which email follows a status change. Undoing an outcome sends nothing. */
export function kindForChange(from: Status, to: Status): EmailKind | null {
  if (to === "confirmed" && from === "pending") return "confirmed";
  if (to === "declined") return "declined";
  if (to === "cancelled") return "cancelled";
  return null;
}

/** Which email repeats where a booking stands now (for "send again"). */
export function kindForStatus(status: Status): EmailKind | null {
  return (
    { pending: "received", confirmed: "confirmed", declined: "declined", cancelled: "cancelled" } as Partial<
      Record<Status, EmailKind>
    >
  )[status] ?? null;
}

/** Puts a line in the booking's history. Never throws. */
export async function logEvent(reservationId: string, message: string) {
  try {
    const sql = getSql();
    await sql`
      INSERT INTO reservation_events (reservation_id, message)
      SELECT id, ${message}::text FROM reservations WHERE id = ${reservationId}::uuid`;
  } catch (error) {
    console.error("[email] could not write history", error);
  }
}

/** Salon addresses, from ADMIN_NOTIFY_EMAIL (comma separated). */
const salonAddresses = () =>
  (process.env.ADMIN_NOTIFY_EMAIL ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a));

/** Customers reply to the salon, not to the sending address. */
const replyTo = () => process.env.EMAIL_REPLY_TO?.trim() || salonAddresses()[0];

/**
 * Emails a customer and records the result in the booking's history.
 * Returns a sentence for the salon when the customer was NOT emailed, else null.
 */
export async function emailCustomer(
  b: Booking,
  kind: EmailKind,
): Promise<string | null> {
  const name = kindNames[kind];
  if (!b.email) {
    await logEvent(b.id, `No ${name} sent: no email address on file`);
    return "this customer has no email address, so please tell them yourself";
  }
  const today = salonToday();
  const started =
    b.appointment_date < today ||
    isPastSlot(b.appointment_date, b.appointment_time);
  // "We look forward to seeing you" makes no sense once the visit has started,
  // e.g. when the salon records a walk-in or tidies up old requests.
  if (started && kind !== "received" && kind !== "declined") {
    await logEvent(b.id, `No ${name} sent: the appointment time has already passed`);
    return "the appointment time has already passed";
  }
  const message = customerEmail(b, kind, await getRoster(), today);
  const result: SendResult = await sendEmail({
    to: b.email,
    replyTo: replyTo(),
    ...message,
  });
  if (result.ok) {
    await logEvent(b.id, `Customer emailed: ${name}`);
    return null;
  }
  await logEvent(b.id, `Could not send ${name}: ${result.error}`);
  return result.error;
}

/** A new request from the website: alert the salon, acknowledge the customer. */
export async function notifyNewRequest(b: Booking) {
  const to = salonAddresses();
  if (to.length === 0) {
    console.warn("[email] ADMIN_NOTIFY_EMAIL is not set; the salon was not alerted");
    await logEvent(b.id, "Salon alert not sent: ADMIN_NOTIFY_EMAIL is not set");
  } else {
    const result = await sendEmail({
      to,
      replyTo: b.email ?? undefined,
      ...salonAlertEmail(b, await getRoster()),
    });
    if (!result.ok) {
      console.error("[email] salon alert failed:", result.error);
      await logEvent(b.id, `Salon alert not sent: ${result.error}`);
    }
  }
  await emailCustomer(b, "received");
}
