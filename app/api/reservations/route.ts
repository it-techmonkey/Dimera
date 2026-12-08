import { after, NextResponse } from "next/server";
import { bookingWindowDays, runsPastClosing } from "@/lib/availability";
import { menuItems, serviceDuration, timeSlots } from "@/lib/data";
import type { Roster } from "@/lib/roster";
import { getRoster } from "@/lib/staff";
import { notifyNewRequest } from "@/lib/email/notify";
import { getCustomer } from "@/lib/customer/auth";
import { insertIfFree } from "@/lib/slots";
import { sendMetaEvent, visitorContext } from "@/lib/meta-capi";
import { metaEventId, serviceParams } from "@/lib/meta-pixel";
import { cleanText } from "@/lib/text";
import { addDays, isPastSlot, isRealDate, salonToday } from "@/lib/time";

const fields = [
  "service",
  "stylist",
  "appointment_date",
  "appointment_time",
  "name",
  "email",
  "phone",
  "notes",
] as const;

type Reservation = Record<(typeof fields)[number], string>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reads the request as tidy text, or null if it isn't what the form sends. */
function parse(body: unknown): Reservation | null {
  if (typeof body !== "object" || body === null) return null;
  const input = body as Record<string, unknown>;
  const result = {} as Reservation;
  for (const field of fields) {
    const value = input[field] ?? "";
    if (typeof value !== "string") return null;
    result[field] = cleanText(value);
  }
  return result;
}

function validate(r: Reservation, roster: Roster): string | null {
  if (!menuItems.some((s) => s.id === r.service)) return "Please choose a service.";
  if (r.stylist !== "any" && !roster.isAssigned(r.stylist))
    return "Please choose an artisan.";
  if (!isRealDate(r.appointment_date)) return "Please choose a valid date.";
  const today = salonToday();
  if (r.appointment_date < today)
    return "Please choose a date that is not in the past.";
  if (r.appointment_date > addDays(today, bookingWindowDays))
    return "Please choose a date within the next year.";
  if (!timeSlots.includes(r.appointment_time)) return "Please choose a valid time.";
  if (isPastSlot(r.appointment_date, r.appointment_time))
    return "That time has already passed today. Please choose a later one.";
  if (runsPastClosing(r.appointment_time, serviceDuration(r.service)))
    return "That treatment would run past closing time. Please choose an earlier time.";
  if (!r.name || r.name.length > 100) return "Please enter your name.";
  if (r.email.length > 254 || !emailPattern.test(r.email))
    return "Please enter a valid email.";
  if (r.phone.length > 40 || r.phone.replace(/\D/g, "").length < 7)
    return "Please enter your phone number.";
  if (r.notes.length > 1000) return "Notes are too long.";
  return null;
}

export async function POST(request: Request) {
  const r = parse(await request.json().catch(() => null));
  if (!r) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const roster = await getRoster();
  const problem = validate(r, roster);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    const minutes = serviceDuration(r.service);
    const notes = r.notes || null;
    // Signed in? The booking joins their account.
    const customer = await getCustomer();
    const id = await insertIfFree({
      customerId: customer?.id ?? null,
      service: r.service,
      stylist: r.stylist,
      date: r.appointment_date,
      time: r.appointment_time,
      minutes,
      name: r.name,
      email: r.email,
      phone: r.phone,
      notes,
    });
    if (!id)
      return NextResponse.json(
        {
          error:
            r.stylist === "any"
              ? "Sorry, that time has just been taken. Please choose another time."
              : "Sorry, that artisan is no longer free at that time. Please choose another time or artisan.",
          code: "slot_taken",
        },
        { status: 409 },
      );
    // Email after the customer has their answer: a slow mail service must not
    // delay, or fail, a booking that is already saved.
    after(() =>
      notifyNewRequest({
        ...r,
        id,
        created_at: new Date().toISOString(),
        notes,
        admin_notes: null,
        source: "website",
        status: "pending",
        duration_min: minutes,
        payment_amount: null,
        payment_method: null,
        paid_on: null,
      }).catch((error) => console.error("[reservation] email step failed", error)),
    );
    // Meta Conversions API: the same Schedule and Lead the browser sends, with
    // matching event IDs so each is counted once.
    const visitor = visitorContext(request);
    const person = {
      email: r.email,
      phone: r.phone,
      name: r.name,
      externalId: customer?.id,
    };
    const data = serviceParams(r.service);
    after(() =>
      Promise.all([
        sendMetaEvent({ name: "Schedule", id: metaEventId.schedule(id), visitor, person, data }),
        sendMetaEvent({ name: "Lead", id: metaEventId.lead(id), visitor, person, data }),
      ]),
    );
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (error) {
    console.error("[reservation] could not save", error);
    return NextResponse.json(
      {
        error: "We couldn't save your reservation. Please try again in a moment.",
        // While developing, say what actually went wrong. Never in production.
        ...(process.env.NODE_ENV === "development" && {
          detail: error instanceof Error ? error.message : String(error),
        }),
      },
      { status: 500 },
    );
  }
}
