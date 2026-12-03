"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { requireAdmin, signIn, signOut } from "@/lib/admin/auth";
import {
  assignBooking,
  changeStatus,
  createBooking,
  findConflicts,
  getBooking,
  removeBooking,
  saveAdminNotes,
  updateBooking,
  type BookingInput,
} from "@/lib/admin/bookings";
import {
  isStatus,
  nextStatuses,
  serviceName,
  statusLabels,
  type Booking,
} from "@/lib/bookings";
import { fromMinutes, toMinutes } from "@/lib/availability";
import { menuItems, serviceDuration } from "@/lib/data";
import { getRoster } from "@/lib/staff";
import type { Roster } from "@/lib/roster";
import { emailCustomer, kindForChange, kindForStatus } from "@/lib/email/notify";
import {
  clearPayment,
  savePayment,
} from "@/lib/admin/payments";
import {
  canTakePayment,
  formatAed,
  isMethod,
  methodLabels,
  parseAmount,
} from "@/lib/payments";
import { serviceCategory } from "@/lib/commission";
import { cleanText } from "@/lib/text";
import { formatShortDate, isRealDate, salonToday } from "@/lib/time";

export type ActionResult = {
  ok?: boolean;
  error?: string;
  /** Set when the artisan is already booked; the salon may choose to go ahead. */
  clash?: string;
  /** Something the salon should know even though the change went through. */
  notice?: string;
};

/** What a change reports internally; `id` is the booking to show next. */
type Outcome = ActionResult & { id?: string };

const GONE = "This booking no longer exists. Please refresh the page.";
const NEEDS_PERSON =
  "Please choose which team member will do this booking before confirming it.";
const FAILED = "That could not be saved. Please try again in a moment.";

/** Runs a change, turning unexpected failures into a message the salon can act on. */
async function attempt(work: () => Promise<Outcome>): Promise<Outcome> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    console.error("[admin] action failed", error);
    return { error: FAILED };
  }
}

const refreshAdmin = () => revalidatePath("/admin", "layout");

/** A sentence about what the slot would run into, or null when it is free. */
async function clashMessage(
  slot: Pick<
    Booking,
    "stylist" | "appointment_date" | "appointment_time" | "duration_min"
  >,
  id: string | null,
) {
  const { clashes, full } = await findConflicts(slot, id);
  const roster = await getRoster();
  const when = formatShortDate(slot.appointment_date);
  const [clash] = clashes;
  if (clash)
    return `${roster.name(slot.stylist)} is already booked ${clash.appointment_time}–${fromMinutes(toMinutes(clash.appointment_time) + clash.duration_min)} on ${when} (${clash.name}, ${serviceName(clash.service)}).`;
  if (full)
    return `There aren't enough free team members between ${slot.appointment_time} and ${fromMinutes(toMinutes(slot.appointment_time) + slot.duration_min)} on ${when} to cover every booking.`;
  return null;
}

// ---------- Sign in / out ----------

export async function loginAction(
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  const password = form.get("password");
  if (typeof password !== "string" || !password || password.length > 500)
    return { error: "Please enter the password." };

  const result = await attempt(async () => ({
    error: (await signIn(password)) ?? undefined,
  }));
  if (result.error === FAILED)
    return { error: "Sign-in is unavailable right now. Please try again." };
  if (result.error) return result;
  redirect("/admin");
}

export async function logoutAction() {
  await signOut();
  redirect("/admin/login");
}

// ---------- Bookings ----------

export async function setStatusAction(
  id: string,
  from: string,
  to: string,
  force: boolean,
): Promise<ActionResult> {
  await requireAdmin();
  if (!isStatus(from) || !isStatus(to)) return { error: "Unknown status." };

  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    if (booking.status !== from)
      return {
        error: `This booking is now "${statusLabels[booking.status]}". The page has been refreshed.`,
      };
    if (!nextStatuses(from, booking.appointment_date, salonToday()).includes(to))
      return { error: "That change isn't possible for this booking." };
    // A recorded payment must be removed (and refunded, if needed) first, so the
    // takings never include money for a visit that didn't happen.
    if (
      booking.payment_amount !== null &&
      (to === "cancelled" || to === "declined" || to === "pending")
    )
      return {
        error: `${formatAed(booking.payment_amount)} is recorded as collected for this booking. Remove the payment first (refund the customer if needed).`,
      };
    // The customer's confirmation names who they will see.
    if (to === "confirmed" && !(await getRoster()).isAssigned(booking.stylist))
      return { error: NEEDS_PERSON };
    // Confirming, or bringing a closed booking back, takes the artisan's time again.
    const holds = (status: string) => status === "pending" || status === "confirmed";
    if ((to === "confirmed" || (to === "pending" && !holds(from))) && force !== true) {
      const clash = await clashMessage(booking, booking.id);
      if (clash) return { clash };
    }
    const changed = await changeStatus(
      booking.id,
      from,
      to,
      `${statusLabels[from]} → ${statusLabels[to]}`,
    );
    if (!changed)
      return { error: "This booking was just changed elsewhere. Please check it again." };
    const kind = kindForChange(from, to);
    const problem = kind
      ? await emailCustomer({ ...booking, status: to }, kind)
      : null;
    return problem
      ? { ok: true, notice: `Saved, but the customer was not emailed: ${problem}.` }
      : { ok: true };
  });

  if (!result.clash) refreshAdmin();
  return result;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readBooking(
  form: FormData,
  current: Booking | null,
  roster: Roster,
): BookingInput | { error: string } {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? cleanText(value) : "";
  };
  const input: BookingInput = {
    service: text("service"),
    stylist: text("stylist"),
    appointment_date: text("appointment_date"),
    appointment_time: text("appointment_time"),
    name: text("name"),
    email: text("email") || null,
    phone: text("phone"),
    notes: text("notes") || null,
    duration_min: 0,
  };

  const length = text("duration_min");
  if (length === "") input.duration_min = serviceDuration(input.service);
  else if (/^\d{1,3}$/.test(length) && Number(length) >= 5 && Number(length) <= 600)
    input.duration_min = Number(length);
  else return { error: "The length must be between 5 and 600 minutes." };

  // A service or artisan since removed from the site may stay on its booking.
  if (
    input.service !== current?.service &&
    !menuItems.some((s) => s.id === input.service)
  )
    return { error: "Please choose a service." };
  if (
    input.stylist !== current?.stylist &&
    input.stylist !== "any" &&
    !roster.isAssigned(input.stylist)
  )
    return { error: "Please choose a team member." };
  // Past dates are allowed so the salon can record walk-ins afterwards.
  if (
    !isRealDate(input.appointment_date) ||
    input.appointment_date < "2000-01-01" ||
    input.appointment_date > "2100-12-31"
  )
    return { error: "Please choose a valid date." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.appointment_time))
    return { error: "Please choose a valid time." };
  if (!input.name || input.name.length > 100)
    return { error: "Please enter the customer's name." };
  if (input.phone.length > 40 || input.phone.replace(/\D/g, "").length < 7)
    return { error: "Please enter a valid phone number." };
  if (input.email && (input.email.length > 254 || !emailPattern.test(input.email)))
    return { error: "Please enter a valid email, or leave it empty." };
  if ((input.notes?.length ?? 0) > 1000) return { error: "Notes are too long." };
  return input;
}

/** A readable summary of an edit for the booking's history. */
function describeChanges(before: Booking, after: BookingInput, roster: Roster) {
  const slot = (b: BookingInput) =>
    `${formatShortDate(b.appointment_date)} ${b.appointment_time}`;
  const changes: string[] = [];
  if (slot(before) !== slot(after))
    changes.push(`Rescheduled: ${slot(before)} → ${slot(after)}`);
  if (before.stylist !== after.stylist)
    changes.push(
      `Assigned to: ${roster.name(before.stylist)} → ${roster.name(after.stylist)}`,
    );
  if (before.service !== after.service)
    changes.push(
      `Service: ${serviceName(before.service)} → ${serviceName(after.service)}`,
    );
  if (
    before.name !== after.name ||
    before.email !== after.email ||
    before.phone !== after.phone
  )
    changes.push("Customer details updated");
  if (before.duration_min !== after.duration_min)
    changes.push(`Length: ${before.duration_min} → ${after.duration_min} min`);
  if (before.notes !== after.notes) changes.push("Customer notes updated");
  return changes.join(" · ");
}

/** Creates a booking when `id` is null, otherwise edits that booking. */
export async function saveBookingAction(
  id: string | null,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const result = await attempt(async () => {
    const current = id === null ? null : await getBooking(String(id));
    if (id !== null && !current) return { error: GONE };

    const roster = await getRoster();
    const input = readBooking(form, current, roster);
    if ("error" in input) return input;

    const newStatus = form.get("status") === "pending" ? "pending" : "confirmed";
    const status = current?.status ?? newStatus;
    // A confirmed booking always has someone to do it.
    if (status === "confirmed" && !roster.isAssigned(input.stylist))
      return { error: NEEDS_PERSON };
    const slotChanged =
      !current ||
      current.duration_min !== input.duration_min ||
      current.stylist !== input.stylist ||
      current.appointment_date !== input.appointment_date ||
      current.appointment_time !== input.appointment_time;
    if (
      (status === "confirmed" || status === "pending") &&
      slotChanged &&
      form.get("force") !== "yes"
    ) {
      const clash = await clashMessage(input, current?.id ?? null);
      if (clash) return { clash };
    }

    if (!current) {
      const message = `Added by the salon as "${statusLabels[newStatus]}"`;
      const created = await createBooking(input, newStatus, message);
      // A booking made for the customer by phone is confirmed: tell them in writing.
      // Nothing after the save may fail: an error would make them add it again.
      if (newStatus === "confirmed")
        await emailCustomer(
          {
            ...input,
            id: created,
            status: newStatus,
            created_at: new Date().toISOString(),
            admin_notes: null,
            source: "salon",
            payment_amount: null,
            payment_method: null,
            paid_on: null,
          },
          "confirmed",
        );
      return { id: created };
    }
    const message = describeChanges(current, input, roster);
    if (message && !(await updateBooking(current.id, input, message, serviceCategory(input.service))))
      return { error: GONE };
    const moved =
      current.appointment_date !== input.appointment_date ||
      current.appointment_time !== input.appointment_time ||
      current.stylist !== input.stylist ||
      current.service !== input.service;
    if (current.status === "confirmed" && moved)
      await emailCustomer({ ...current, ...input }, "rescheduled");
    return { id: current.id };
  });

  if (!result.id) return result;
  refreshAdmin();
  redirect(`/admin/bookings/${result.id}`);
}

export async function saveNotesAction(
  id: string,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const value = form.get("admin_notes");
  const notes = typeof value === "string" ? cleanText(value) : "";
  if (notes.length > 2000) return { error: "Notes are too long." };

  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    return booking && (await saveAdminNotes(booking.id, notes || null))
      ? { ok: true }
      : { error: GONE };
  });
  refreshAdmin();
  return result;
}

export async function deleteBookingAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    return (await removeBooking(booking.id))
      ? { ok: true }
      : { error: "Only declined or cancelled bookings can be deleted." };
  });
  if (!result.ok) return result;
  refreshAdmin();
  redirect("/admin/bookings");
}

/** Sends the customer the email that matches where their booking stands now. */
export async function resendEmailAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    const kind = kindForStatus(booking.status);
    if (!kind) return { error: "There is no email for this status." };
    const problem = await emailCustomer(booking, kind);
    return problem
      ? { error: `The customer was not emailed: ${problem}.` }
      : { ok: true };
  });
  refreshAdmin();
  return result;
}

/**
 * Gives a booking to a team member (or, for a new request, takes it back).
 * `from` is who the page showed, so a stale page can't overwrite a newer choice.
 */
export async function assignAction(
  id: string,
  from: string,
  to: string,
  force: boolean,
): Promise<ActionResult> {
  await requireAdmin();
  if (typeof from !== "string" || typeof to !== "string")
    return { error: "Please choose a team member." };

  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    const roster = await getRoster();
    // Anyone can be un-assigned only while the request is still new.
    const allowed =
      roster.isAssigned(to) ||
      (to === "any" && booking.status === "pending");
    if (!allowed) return { error: "Please choose a team member." };
    if (booking.stylist !== from)
      return {
        error: `This booking is now with ${roster.name(booking.stylist)}. The page has been refreshed.`,
      };
    if (to === from) return { ok: true };

    // Only bookings that hold time can clash.
    const holds = booking.status === "pending" || booking.status === "confirmed";
    if (holds && to !== "any" && force !== true) {
      const clash = await clashMessage({ ...booking, stylist: to }, booking.id);
      if (clash) return { clash };
    }

    const message =
      from === "any"
        ? `Assigned to ${roster.name(to)}`
        : to === "any"
          ? `Taken off ${roster.name(from)}, now unassigned`
          : `Reassigned: ${roster.name(from)} → ${roster.name(to)}`;
    if (!(await assignBooking(booking.id, from, to, message, serviceCategory(booking.service))))
      return { error: "This booking was just changed elsewhere. Please check it again." };

    // A confirmed customer has been told who they'd see: tell them of a change.
    if (booking.status === "confirmed" && to !== "any") {
      const problem = await emailCustomer({ ...booking, stylist: to }, "rescheduled");
      if (problem)
        return {
          ok: true,
          notice: `Assigned, but the customer was not emailed about the change: ${problem}.`,
        };
    }
    return { ok: true };
  });

  if (!result.clash) refreshAdmin();
  return result;
}

// ---------- Payments ----------

const sameAmount = (a: string | null, b: string) =>
  (a === null && b === "") || (a !== null && b !== "" && Number(a) === Number(b));

/**
 * Records, or changes, the payment collected for a visit. `expected` is the
 * amount the page showed ("" for none), so a stale page can't overwrite a
 * newer record.
 */
export async function recordPaymentAction(
  id: string,
  expected: string,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? cleanText(value) : "";
  };

  const method = text("method");
  if (!isMethod(method)) return { error: "Please choose how it was paid." };
  // "No charge" collects nothing but takes the visit off the unpaid list.
  const amount = method === "waived" ? "0.00" : parseAmount(text("amount"));
  if (amount === null)
    return {
      error:
        "Please enter the amount collected, e.g. 150 or 150.50 (up to AED 100,000).",
    };
  if (method !== "waived" && Number(amount) === 0)
    return { error: "Please enter an amount above zero, or choose No charge." };

  const paidOn = text("paid_on") || salonToday();
  if (!isRealDate(paidOn) || paidOn < "2000-01-01")
    return { error: "Please choose the date it was collected." };
  if (paidOn > salonToday())
    return { error: "The collection date can't be in the future." };

  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    if (!canTakePayment(booking.status))
      return { error: "Payments can be recorded once the booking is confirmed." };
    if (!sameAmount(booking.payment_amount, String(expected)))
      return {
        error: "This payment was just changed elsewhere. The page has been refreshed.",
      };

    const had = booking.payment_amount !== null;
    const label =
      method === "waived"
        ? "No charge"
        : `${formatAed(amount)} (${methodLabels[method].toLowerCase()})`;
    const message = had
      ? `Payment changed: ${formatAed(booking.payment_amount)} → ${label}`
      : `Payment recorded: ${label}`;
    if (!(await savePayment(booking.id, booking.payment_amount, { amount, method, paid_on: paidOn }, message, serviceCategory(booking.service))))
      return { error: "This payment was just changed elsewhere. Please check it again." };

    // Taking payment for a visit that has happened closes it.
    if (
      form.get("complete") === "yes" &&
      booking.status === "confirmed" &&
      nextStatuses("confirmed", booking.appointment_date, salonToday()).includes("completed")
    )
      await changeStatus(booking.id, "confirmed", "completed", "Confirmed → Completed");
    return { ok: true };
  });

  refreshAdmin();
  return result;
}

export async function removePaymentAction(
  id: string,
  expected: string,
): Promise<ActionResult> {
  await requireAdmin();
  const result = await attempt(async () => {
    const booking = await getBooking(String(id));
    if (!booking) return { error: GONE };
    if (booking.payment_amount === null || !sameAmount(booking.payment_amount, String(expected)))
      return { error: "This payment was just changed elsewhere. The page has been refreshed." };
    const was =
      booking.payment_method === "waived"
        ? "no charge"
        : `${formatAed(booking.payment_amount)}, ${(methodLabels[booking.payment_method as keyof typeof methodLabels] ?? booking.payment_method ?? "").toLowerCase()}`;
    return (await clearPayment(booking.id, booking.payment_amount, `Payment record removed (was ${was})`))
      ? { ok: true }
      : { error: "This payment was just changed elsewhere. Please check it again." };
  });
  refreshAdmin();
  return result;
}
