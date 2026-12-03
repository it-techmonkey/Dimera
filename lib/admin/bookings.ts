import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import { isStatus, type Booking, type Status } from "@/lib/bookings";
import { checkSlot, toMinutes } from "@/lib/availability";
import { getRoster } from "@/lib/staff";
import { commissionRateFor, commissionStaffFor } from "./commission";
import { cleanText, shorten } from "@/lib/text";
import { addDays, isRealDate, salonToday } from "@/lib/time";
import { requireAdmin } from "./auth";

type Sql = ReturnType<typeof getSql>;

/** Every function here checks the session itself before touching customer data. */
async function adminSql() {
  await requireAdmin();
  return getSql();
}

const columns = bookingColumns;

// ---------- Filters ----------

export type Filters = {
  q: string;
  status: Status | "";
  stylist: string;
  from: string;
  to: string;
  page: number;
};

export type SearchParams = Record<string, string | string[] | undefined>;

export const firstParam = (value: string | string[] | undefined) =>
  cleanText((Array.isArray(value) ? value[0] : value) ?? "");

/** A date from the URL, or "" when missing, invalid or absurdly far away. */
export function dateParam(value: string | string[] | undefined) {
  const date = firstParam(value);
  return isRealDate(date) && date >= "2000-01-01" && date <= "2100-12-31"
    ? date
    : "";
}

export function parseFilters(params: SearchParams): Filters {
  const status = firstParam(params.status);
  const page = Number(firstParam(params.page));
  return {
    q: shorten(firstParam(params.q), 100),
    status: isStatus(status) ? status : "",
    stylist: firstParam(params.stylist).slice(0, 50),
    from: dateParam(params.from),
    to: dateParam(params.to),
    page: Number.isInteger(page) && page > 0 && page < 100_000 ? page : 1,
  };
}

function where(sql: Sql, f: Omit<Filters, "page">) {
  // "050 123" should find a stored "+971 50 123 4567", so ignore punctuation
  // and the leading zero. Only applies to searches that look like a phone.
  const digits = /^[\d\s()+-]+$/.test(f.q)
    ? f.q.replace(/\D/g, "").replace(/^0+/, "")
    : "";
  return sql`
    (${f.status}::text = '' OR status = ${f.status})
    AND (${f.stylist}::text = '' OR stylist = ${f.stylist})
    AND (${f.from}::text = '' OR appointment_date >= NULLIF(${f.from}::text, '')::date)
    AND (${f.to}::text = '' OR appointment_date <= NULLIF(${f.to}::text, '')::date)
    AND (
      ${f.q}::text = ''
      OR position(lower(${f.q}::text) in lower(name)) > 0
      OR position(lower(${f.q}::text) in lower(coalesce(email, ''))) > 0
      OR (${digits}::text <> ''
        AND position(${digits}::text in regexp_replace(phone, '[^0-9]', '', 'g')) > 0)
    )`;
}

// ---------- Reading ----------

const PAGE_SIZE = 25;

export async function listBookings(filters: Filters) {
  const sql = await adminSql();
  const [{ count }] = await sql`
    SELECT count(*)::int AS count FROM reservations WHERE ${where(sql, filters)}`;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const rows = await sql`
    SELECT ${columns(sql)} FROM reservations WHERE ${where(sql, filters)}
    ORDER BY reservations.appointment_date DESC, reservations.appointment_time DESC, reservations.id
    LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;
  return { rows: rows as Booking[], count: count as number, page, pages };
}

export async function exportBookings(filters: Filters) {
  const sql = await adminSql();
  return (await sql`
    SELECT ${columns(sql)} FROM reservations WHERE ${where(sql, filters)}
    ORDER BY reservations.appointment_date DESC, reservations.appointment_time DESC, reservations.id`) as Booking[];
}

export async function countPending() {
  const sql = await adminSql();
  const [{ count }] = await sql`
    SELECT count(*)::int AS count FROM reservations WHERE status = 'pending'`;
  return count as number;
}

export type OverviewStats = Record<
  "pending" | "today" | "upcoming" | "overdue",
  number
>;

export async function getOverview() {
  const sql = await adminSql();
  const today = salonToday();
  const [[stats], pending, schedule] = await Promise.all([
    sql`
      SELECT
        count(*) FILTER (WHERE status = 'pending')::int AS pending,
        count(*) FILTER (
          WHERE status IN ('confirmed', 'completed', 'no_show')
            AND appointment_date = ${today}::date
        )::int AS today,
        count(*) FILTER (
          WHERE status = 'confirmed' AND appointment_date > ${today}::date
            AND appointment_date <= ${addDays(today, 7)}::date
        )::int AS upcoming,
        count(*) FILTER (
          WHERE status = 'confirmed' AND appointment_date < ${today}::date
        )::int AS overdue
      FROM reservations`,
    // Soonest appointments first: those need an answer most urgently.
    sql`
      SELECT ${columns(sql)} FROM reservations WHERE status = 'pending'
      ORDER BY reservations.appointment_date, appointment_time, reservations.created_at
      LIMIT 20`,
    sql`
      SELECT ${columns(sql)} FROM reservations
      WHERE reservations.appointment_date = ${today}::date
        AND status IN ('confirmed', 'completed', 'no_show')
      ORDER BY appointment_time, name`,
  ]);
  return {
    today,
    stats: stats as OverviewStats,
    pending: pending as Booking[],
    schedule: schedule as Booking[],
  };
}

/** Bookings that occupy the diary between two dates, inclusive. */
export async function getDiary(from: string, to: string) {
  const sql = await adminSql();
  return (await sql`
    SELECT ${columns(sql)} FROM reservations
    WHERE reservations.appointment_date BETWEEN ${from}::date AND ${to}::date
      AND status NOT IN ('cancelled', 'declined')
    ORDER BY reservations.appointment_date, appointment_time, reservations.created_at`) as Booking[];
}

const uuidPattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function getBooking(id: string) {
  const sql = await adminSql();
  if (!uuidPattern.test(id)) return null;
  const [row] = await sql`
    SELECT ${columns(sql)} FROM reservations WHERE id = ${id}::uuid`;
  return (row as Booking | undefined) ?? null;
}

type Slot = Pick<
  Booking,
  "stylist" | "appointment_date" | "appointment_time" | "duration_min"
>;

/**
 * What a booking in this slot would run into: bookings for the same artisan
 * that overlap it, or other bookings that would be left with nobody to do
 * them. Bookings that hold time are pending, confirmed and completed.
 */
export async function findConflicts(slot: Slot, exceptId: string | null) {
  const sql = await adminSql();
  const rows = (await sql`
    SELECT ${columns(sql)} FROM reservations
    WHERE reservations.appointment_date = ${slot.appointment_date}::date
      AND status IN ('pending', 'confirmed', 'completed')
      AND (${exceptId}::uuid IS NULL OR id <> ${exceptId}::uuid)`) as Booking[];
  const start = toMinutes(slot.appointment_time);
  const check = checkSlot(
    rows.map((r) => {
      const from = toMinutes(r.appointment_time);
      return { id: r.id, stylist: r.stylist, start: from, end: from + r.duration_min };
    }),
    slot.stylist,
    start,
    start + slot.duration_min,
    (await getRoster()).artisanIds,
  );
  return {
    clashes: rows.filter((r) => check.clashes.some((c) => c.id === r.id)),
    full: check.full,
  };
}

export async function getBookingContext(booking: Booking) {
  const sql = await adminSql();
  const [events, history, conflicts] = await Promise.all([
    sql`
      SELECT id::text AS id, message,
        to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at
      FROM reservation_events WHERE reservation_id = ${booking.id}::uuid
      ORDER BY reservation_events.id DESC`,
    sql`
      SELECT ${columns(sql)} FROM reservations
      WHERE id <> ${booking.id}::uuid
        AND right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)
          = right(regexp_replace(${booking.phone}::text, '[^0-9]', '', 'g'), 9)
      ORDER BY reservations.appointment_date DESC, appointment_time DESC
      LIMIT 10`,
    findConflicts(booking, booking.id),
  ]);
  return {
    events: events as { id: string; message: string; created_at: string }[],
    history: history as Booking[],
    conflicts,
  };
}

export type Customer = {
  name: string;
  phone: string;
  email: string | null;
  bookings: number;
  completed: number;
  no_shows: number;
  last_visit: string | null;
  next_visit: string | null;
  /** AED collected across all of their visits, e.g. "450.00". */
  paid: string;
};

/** One row per phone number; the last 9 digits match +971 5x and 05x alike. */
export async function listCustomers(q: string, requestedPage: number) {
  const sql = await adminSql();
  const today = salonToday();
  const key = sql`right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)`;
  // Find matching people first, then count all of each person's bookings.
  const matching = sql`${key} IN (
    SELECT ${key} FROM reservations
    WHERE ${where(sql, { q, status: "", stylist: "", from: "", to: "" })})`;

  const [{ count }] = await sql`
    SELECT count(DISTINCT ${key})::int AS count FROM reservations WHERE ${matching}`;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(requestedPage, pages);
  const rows = await sql`
    SELECT
      (array_agg(name ORDER BY created_at DESC))[1] AS name,
      (array_agg(phone ORDER BY created_at DESC))[1] AS phone,
      (array_agg(email ORDER BY created_at DESC) FILTER (WHERE email IS NOT NULL))[1] AS email,
      count(*)::int AS bookings,
      count(*) FILTER (WHERE status = 'completed')::int AS completed,
      count(*) FILTER (WHERE status = 'no_show')::int AS no_shows,
      (max(appointment_date) FILTER (WHERE status = 'completed'))::text AS last_visit,
      (min(appointment_date) FILTER (
        WHERE status = 'confirmed' AND appointment_date >= ${today}::date
      ))::text AS next_visit,
      coalesce(sum(payment_amount), 0)::text AS paid
    FROM reservations WHERE ${matching}
    GROUP BY ${key}
    ORDER BY max(created_at) DESC
    LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;
  return { rows: rows as Customer[], count: count as number, page, pages };
}

// ---------- Changing. Each change and its history entry are one statement. ----------

/** False when the status had already changed, e.g. in another tab. */
export async function changeStatus(
  id: string,
  from: Status,
  to: Status,
  message: string,
) {
  const sql = await adminSql();
  const rows = await sql`
    WITH changed AS (
      UPDATE reservations SET status = ${to}
      WHERE id = ${id}::uuid AND status = ${from} RETURNING id
    )
    INSERT INTO reservation_events (reservation_id, message)
    SELECT id, ${message}::text FROM changed RETURNING reservation_id`;
  return rows.length > 0;
}

export type BookingInput = Omit<
  Booking,
  | "id"
  | "created_at"
  | "admin_notes"
  | "source"
  | "status"
  | "payment_amount"
  | "payment_method"
  | "paid_on"
>;

export async function createBooking(
  b: BookingInput,
  status: "pending" | "confirmed",
  message: string,
) {
  const sql = await adminSql();
  const [row] = await sql`
    WITH created AS (
      INSERT INTO reservations
        (service, stylist, appointment_date, appointment_time, duration_min,
         name, email, phone, notes, status, source)
      VALUES
        (${b.service}, ${b.stylist}, ${b.appointment_date}::date, ${b.appointment_time},
         ${b.duration_min}::int,
         ${b.name}, ${b.email}, ${b.phone}, ${b.notes}, ${status}, 'salon')
      RETURNING id
    )
    INSERT INTO reservation_events (reservation_id, message)
    SELECT id, ${message}::text FROM created RETURNING reservation_id`;
  return row.reservation_id as string;
}

export async function updateBooking(
  id: string,
  b: BookingInput,
  message: string,
  category: string,
) {
  const sql = await adminSql();
  const rows = await sql`
    WITH changed AS (
      UPDATE reservations SET
        service = ${b.service}, stylist = ${b.stylist},
        appointment_date = ${b.appointment_date}::date,
        appointment_time = ${b.appointment_time}, duration_min = ${b.duration_min}::int,
        name = ${b.name}, email = ${b.email}, phone = ${b.phone}, notes = ${b.notes},
        commission_staff = CASE WHEN payment_amount IS NULL THEN NULL
          ELSE ${commissionStaffFor(sql, b.stylist)} END,
        commission_rate = CASE WHEN payment_amount IS NULL THEN NULL
          ELSE ${commissionRateFor(sql, b.stylist, category)} END,
        -- A new time deserves a new reminder.
        reminder_sent_at = CASE
          WHEN appointment_date = ${b.appointment_date}::date
            AND appointment_time = ${b.appointment_time} THEN reminder_sent_at
          ELSE NULL END
      WHERE id = ${id}::uuid RETURNING id
    )
    INSERT INTO reservation_events (reservation_id, message)
    SELECT id, ${message}::text FROM changed RETURNING reservation_id`;
  return rows.length > 0;
}

/** False when the booking is gone or was assigned to someone else meanwhile. */
export async function assignBooking(
  id: string,
  from: string,
  to: string,
  message: string,
  category: string,
) {
  const sql = await adminSql();
  const rows = await sql`
    WITH changed AS (
      UPDATE reservations SET stylist = ${to},
        commission_staff = CASE WHEN payment_amount IS NULL THEN NULL
          ELSE ${commissionStaffFor(sql, to)} END,
        commission_rate = CASE WHEN payment_amount IS NULL THEN NULL
          ELSE ${commissionRateFor(sql, to, category)} END
      WHERE id = ${id}::uuid AND stylist = ${from} RETURNING id
    )
    INSERT INTO reservation_events (reservation_id, message)
    SELECT id, ${message}::text FROM changed RETURNING reservation_id`;
  return rows.length > 0;
}

export async function saveAdminNotes(id: string, notes: string | null) {
  const sql = await adminSql();
  const rows = await sql`
    UPDATE reservations SET admin_notes = ${notes}
    WHERE id = ${id}::uuid RETURNING id`;
  return rows.length > 0;
}

/** False when the booking is gone, not closed, or has a payment recorded. */
export async function removeBooking(id: string) {
  const sql = await adminSql();
  const rows = await sql`
    DELETE FROM reservations
    WHERE id = ${id}::uuid AND status IN ('declined', 'cancelled')
      AND payment_amount IS NULL RETURNING id`;
  return rows.length > 0;
}
