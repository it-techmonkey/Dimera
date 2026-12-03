import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import type { Booking } from "@/lib/bookings";
import { monthRange, salonNow, salonToday, weekStart } from "@/lib/time";
import { commissionRateFor, commissionStaffFor } from "./commission";
import { requireAdmin } from "./auth";

async function adminSql() {
  await requireAdmin();
  return getSql();
}

/** Visits that happened, are not cancelled, and have no payment recorded. */
const awaitingWhere = (sql: ReturnType<typeof getSql>, today: string, now: string) => sql`
  status IN ('confirmed', 'completed') AND payment_amount IS NULL
  AND (reservations.appointment_date < ${today}::date
       OR (reservations.appointment_date = ${today}::date AND appointment_time <= ${now}::text))`;

export async function countAwaitingPayment() {
  const sql = await adminSql();
  const [{ count }] = await sql`
    SELECT count(*)::int AS count FROM reservations
    WHERE ${awaitingWhere(sql, salonToday(), salonNow())}`;
  return count as number;
}

export type PaymentsOverview = {
  today: string;
  collectedToday: string;
  collectedWeek: string;
  collectedMonth: string;
  /** Payments in the month that are not "no charge". */
  paidVisits: number;
  byMethod: { method: string; total: string; count: number }[];
  awaitingCount: number;
  awaiting: Booking[];
  payments: Booking[];
};

export async function getPaymentsOverview(month: string): Promise<PaymentsOverview> {
  const sql = await adminSql();
  const today = salonToday();
  const now = salonNow();
  const { first, last } = monthRange(month);

  const [[totals], byMethod, awaiting, [{ count: awaitingCount }], payments] =
    await Promise.all([
      sql`
        SELECT
          coalesce(sum(payment_amount) FILTER (WHERE paid_on = ${today}::date), 0)::text AS today,
          coalesce(sum(payment_amount) FILTER (
            WHERE paid_on BETWEEN ${weekStart(today)}::date AND ${today}::date), 0)::text AS week,
          coalesce(sum(payment_amount) FILTER (
            WHERE paid_on BETWEEN ${first}::date AND ${last}::date), 0)::text AS month,
          (count(*) FILTER (
            WHERE paid_on BETWEEN ${first}::date AND ${last}::date
              AND payment_method <> 'waived'))::int AS paid_visits
        FROM reservations WHERE payment_amount IS NOT NULL`,
      sql`
        SELECT payment_method AS method, sum(payment_amount)::text AS total, count(*)::int AS count
        FROM reservations
        WHERE payment_amount IS NOT NULL AND paid_on BETWEEN ${first}::date AND ${last}::date
        GROUP BY payment_method ORDER BY sum(payment_amount) DESC`,
      // The oldest unpaid visits first: those have waited longest.
      sql`
        SELECT ${bookingColumns(sql)} FROM reservations
        WHERE ${awaitingWhere(sql, today, now)}
        ORDER BY reservations.appointment_date, appointment_time LIMIT 50`,
      sql`
        SELECT count(*)::int AS count FROM reservations
        WHERE ${awaitingWhere(sql, today, now)}`,
      sql`
        SELECT ${bookingColumns(sql)} FROM reservations
        WHERE payment_amount IS NOT NULL AND paid_on BETWEEN ${first}::date AND ${last}::date
        ORDER BY paid_on DESC, reservations.appointment_date DESC, appointment_time DESC, reservations.id`,
    ]);

  return {
    today,
    collectedToday: totals.today as string,
    collectedWeek: totals.week as string,
    collectedMonth: totals.month as string,
    paidVisits: totals.paid_visits as number,
    byMethod: byMethod as PaymentsOverview["byMethod"],
    awaitingCount: awaitingCount as number,
    awaiting: awaiting as Booking[],
    payments: payments as Booking[],
  };
}

export async function exportPayments(month: string) {
  const sql = await adminSql();
  const { first, last } = monthRange(month);
  return (await sql`
    SELECT ${bookingColumns(sql)} FROM reservations
    WHERE payment_amount IS NOT NULL AND paid_on BETWEEN ${first}::date AND ${last}::date
    ORDER BY paid_on, reservations.appointment_date, appointment_time`) as Booking[];
}

export type Payment = { amount: string; method: string; paid_on: string };

/**
 * Records (or changes) the payment. `expected` is the amount the page showed
 * (null when none), so a stale page can't overwrite a newer record.
 * False when the booking is gone, can't take a payment, or changed meanwhile.
 */
export async function savePayment(
  id: string,
  expected: string | null,
  p: Payment,
  message: string,
  category: string,
) {
  const sql = await adminSql();
  const rows = await sql`
    WITH changed AS (
      UPDATE reservations
      SET payment_amount = ${p.amount}::numeric, payment_method = ${p.method},
          paid_on = ${p.paid_on}::date,
          commission_staff = ${commissionStaffFor(sql, sql`reservations.stylist`)},
          commission_rate = ${commissionRateFor(sql, sql`reservations.stylist`, category)}
      WHERE id = ${id}::uuid AND status IN ('confirmed', 'completed', 'no_show')
        AND payment_amount IS NOT DISTINCT FROM ${expected}::numeric
      RETURNING id
    )
    INSERT INTO reservation_events (reservation_id, message)
    SELECT id, ${message}::text FROM changed RETURNING reservation_id`;
  return rows.length > 0;
}

export async function clearPayment(id: string, expected: string, message: string) {
  const sql = await adminSql();
  const rows = await sql`
    WITH changed AS (
      UPDATE reservations
      SET payment_amount = NULL, payment_method = NULL, paid_on = NULL,
          commission_staff = NULL, commission_rate = NULL
      WHERE id = ${id}::uuid AND payment_amount = ${expected}::numeric
      RETURNING id
    )
    INSERT INTO reservation_events (reservation_id, message)
    SELECT id, ${message}::text FROM changed RETURNING reservation_id`;
  return rows.length > 0;
}
