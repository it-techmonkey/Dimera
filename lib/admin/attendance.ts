import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import type { Booking } from "@/lib/bookings";
import { monthRange } from "@/lib/time";
import { requireAdmin } from "./auth";

async function adminSql() {
  await requireAdmin();
  return getSql();
}

export type DayRow = {
  id: string;
  name: string;
  title: string | null;
  active: boolean;
  /** Their weekly day off, 0 (Sunday) to 6, or null. */
  day_off: number | null;
  status: string | null;
  check_in: string | null;
  check_out: string | null;
  note: string | null;
};

/** Everyone working that day (plus anyone inactive who has a record), with their record. */
export async function getAttendanceDay(date: string) {
  const sql = await adminSql();
  return (await sql`
    SELECT s.id, s.name, s.title, s.active, s.day_off::int AS day_off,
           a.status, a.check_in, a.check_out, a.note
    FROM staff s
    LEFT JOIN attendance a ON a.staff_id = s.id AND a.day = ${date}::date
    WHERE s.active OR a.status IS NOT NULL
    ORDER BY s.active DESC, s.sort_order, s.name`) as DayRow[];
}

export type Entry = {
  staff_id: string;
  /** Null clears the record. */
  status: string | null;
  check_in: string | null;
  check_out: string | null;
  note: string | null;
};

export async function staffIds() {
  const sql = await adminSql();
  return (await sql`SELECT id FROM staff`).map((r) => r.id as string);
}

/** Saves the whole sheet in one go. Entries without a status remove that day's record. */
export async function saveAttendanceDay(date: string, entries: Entry[]) {
  const sql = await adminSql();
  if (entries.length === 0) return;
  await sql.transaction(
    entries.map((e) =>
      e.status === null
        ? sql`DELETE FROM attendance WHERE staff_id = ${e.staff_id} AND day = ${date}::date`
        : sql`
            INSERT INTO attendance (staff_id, day, status, check_in, check_out, note)
            VALUES (${e.staff_id}, ${date}::date, ${e.status}, ${e.check_in}, ${e.check_out}, ${e.note})
            ON CONFLICT (staff_id, day) DO UPDATE SET
              status = EXCLUDED.status, check_in = EXCLUDED.check_in,
              check_out = EXCLUDED.check_out, note = EXCLUDED.note, updated_at = now()`,
    ),
  );
}

export type MonthRecord = {
  staff_id: string;
  day: string;
  status: string;
  check_in: string | null;
  check_out: string | null;
  note: string | null;
};

export async function getAttendanceMonth(month: string) {
  const sql = await adminSql();
  const { first, last } = monthRange(month);
  const [staff, records] = await Promise.all([
    sql`
      SELECT s.id, s.name, s.title, s.active, s.day_off::int AS day_off
      FROM staff s
      WHERE s.active OR EXISTS (
        SELECT 1 FROM attendance a
        WHERE a.staff_id = s.id AND a.day BETWEEN ${first}::date AND ${last}::date)
      ORDER BY s.active DESC, s.sort_order, s.name`,
    sql`
      SELECT staff_id, day::text AS day, status, check_in, check_out, note
      FROM attendance WHERE day BETWEEN ${first}::date AND ${last}::date`,
  ]);
  return {
    staff: staff as Pick<DayRow, "id" | "name" | "title" | "active" | "day_off">[],
    records: records as MonthRecord[],
  };
}

/**
 * Pending and confirmed bookings on `date` given to someone who is away that
 * day: marked absent, on leave or off, or on their weekly day off with nothing
 * recorded to say otherwise.
 */
export async function getAbsenceConflicts(date: string) {
  const sql = await adminSql();
  return (await sql`
    SELECT ${bookingColumns(sql)} FROM reservations
    WHERE reservations.appointment_date = ${date}::date
      AND status IN ('pending', 'confirmed')
      AND stylist IN (
        SELECT s.id FROM staff s
        LEFT JOIN attendance a ON a.staff_id = s.id AND a.day = ${date}::date
        WHERE a.status IN ('absent', 'leave', 'day_off')
           OR (a.status IS NULL AND s.day_off = extract(dow FROM ${date}::date)::int))
    ORDER BY appointment_time`) as Booking[];
}
