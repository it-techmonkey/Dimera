import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import type { Booking } from "@/lib/bookings";
import { monthRange } from "@/lib/time";
import { requireAdmin } from "./auth";

async function adminSql() {
  await requireAdmin();
  return getSql();
}

type Sql = ReturnType<typeof getSql>;
/** A piece of SQL, or a plain value. */
type Part = string | ReturnType<Sql>;

/**
 * SQL for the person and rate a payment earns commission at: the person the
 * visit is with, at their rate for that kind of treatment (or their default).
 * Saved with the payment, so changing a rate later never rewrites past months.
 */
export const commissionStaffFor = (sql: Sql, stylist: Part) => sql`
  (SELECT s.id FROM staff s WHERE s.id = ${stylist})`;

export const commissionRateFor = (sql: Sql, stylist: Part, category: string) => sql`
  coalesce(
    (SELECT r.rate FROM staff_category_rates r WHERE r.staff_id = ${stylist} AND r.category = ${category}),
    (SELECT s.commission_rate FROM staff s WHERE s.id = ${stylist}),
    0)`;

// ---- money, in whole fils, so adding never drifts ----
export const toCents = (amount: string | null | undefined) =>
  Math.round(Number(amount ?? 0) * 100);
export const fromCents = (cents: number) => (cents / 100).toFixed(2);

export type StaffCommission = {
  id: string;
  name: string;
  active: boolean;
  /** Their default rate, in percent. */
  rate: string;
  visits: number;
  collected: string;
  due: string;
  paidOut: string;
  balance: string;
};

export async function getCommissionOverview(month: string) {
  const sql = await adminSql();
  const { first, last } = monthRange(month);
  const [staff, earned, payouts, [orphan]] = await Promise.all([
    sql`
      SELECT id, name, active, commission_rate::text AS rate FROM staff
      ORDER BY active DESC, sort_order, name`,
    sql`
      SELECT commission_staff AS staff_id, count(*)::int AS visits,
             sum(payment_amount)::text AS collected,
             sum(round(payment_amount * commission_rate / 100, 2))::text AS due
      FROM reservations
      WHERE payment_amount > 0 AND commission_staff IS NOT NULL
        AND paid_on BETWEEN ${first}::date AND ${last}::date
      GROUP BY commission_staff`,
    sql`
      SELECT staff_id, sum(amount)::text AS paid FROM commission_payouts
      WHERE month = ${month} GROUP BY staff_id`,
    sql`
      SELECT coalesce(sum(payment_amount), 0)::text AS collected, count(*)::int AS visits
      FROM reservations
      WHERE payment_amount > 0 AND commission_staff IS NULL
        AND paid_on BETWEEN ${first}::date AND ${last}::date`,
  ]);

  const rows: StaffCommission[] = staff
    .map((s) => {
      const e = earned.find((x) => x.staff_id === s.id);
      const p = payouts.find((x) => x.staff_id === s.id);
      const due = toCents(e?.due as string | undefined);
      const paid = toCents(p?.paid as string | undefined);
      return {
        id: s.id as string,
        name: s.name as string,
        active: s.active as boolean,
        rate: s.rate as string,
        visits: Number(e?.visits ?? 0),
        collected: (e?.collected as string | undefined) ?? "0.00",
        due: fromCents(due),
        paidOut: fromCents(paid),
        balance: fromCents(due - paid),
      };
    })
    // Inactive people only matter when something happened that month.
    .filter((r) => r.active || r.visits > 0 || toCents(r.paidOut) > 0);

  return {
    rows,
    unassignedCollected: orphan.collected as string,
    unassignedVisits: orphan.visits as number,
    totals: {
      collected: fromCents(rows.reduce((n, r) => n + toCents(r.collected), 0)),
      due: fromCents(rows.reduce((n, r) => n + toCents(r.due), 0)),
      paidOut: fromCents(rows.reduce((n, r) => n + toCents(r.paidOut), 0)),
      balance: fromCents(rows.reduce((n, r) => n + toCents(r.balance), 0)),
    },
  };
}

export type StatementLine = Booking & { rate: string; commission: string };
export type Payout = {
  id: string;
  amount: string;
  paid_on: string;
  note: string | null;
};

export async function getStatement(staffId: string, month: string) {
  const sql = await adminSql();
  const { first, last } = monthRange(month);
  const [[person], lines, payouts] = await Promise.all([
    sql`SELECT id, name, title, active, commission_rate::text AS rate FROM staff WHERE id = ${staffId}`,
    sql`
      SELECT ${bookingColumns(sql)}, commission_rate::text AS rate,
             round(payment_amount * commission_rate / 100, 2)::text AS commission
      FROM reservations
      WHERE commission_staff = ${staffId} AND payment_amount > 0
        AND paid_on BETWEEN ${first}::date AND ${last}::date
      ORDER BY paid_on, reservations.appointment_date, appointment_time, reservations.id`,
    sql`
      SELECT id::text AS id, amount::text AS amount, paid_on::text AS paid_on, note
      FROM commission_payouts WHERE staff_id = ${staffId} AND month = ${month}
      ORDER BY paid_on, id`,
  ]);
  if (!person) return null;
  const items = lines as StatementLine[];
  const due = items.reduce((n, l) => n + toCents(l.commission), 0);
  const paid = (payouts as Payout[]).reduce((n, p) => n + toCents(p.amount), 0);
  return {
    person: person as { id: string; name: string; title: string | null; active: boolean; rate: string },
    lines: items,
    payouts: payouts as Payout[],
    collected: fromCents(items.reduce((n, l) => n + toCents(l.payment_amount), 0)),
    due: fromCents(due),
    paidOut: fromCents(paid),
    balance: fromCents(due - paid),
  };
}

export async function addPayout(
  staffId: string,
  month: string,
  amount: string,
  paidOn: string,
  note: string | null,
) {
  const sql = await adminSql();
  const rows = await sql`
    INSERT INTO commission_payouts (staff_id, month, amount, paid_on, note)
    SELECT id, ${month}, ${amount}::numeric, ${paidOn}::date, ${note}
    FROM staff WHERE id = ${staffId} RETURNING id`;
  return rows.length > 0;
}

export async function removePayout(id: string) {
  const sql = await adminSql();
  const rows = await sql`DELETE FROM commission_payouts WHERE id = ${id}::bigint RETURNING id`;
  return rows.length > 0;
}

/** Every commissionable payment in a month, for the spreadsheet. */
export async function exportCommission(month: string, staffId: string | null) {
  const sql = await adminSql();
  const { first, last } = monthRange(month);
  return (await sql`
    SELECT ${bookingColumns(sql)}, commission_staff, commission_rate::text AS rate,
           round(payment_amount * commission_rate / 100, 2)::text AS commission
    FROM reservations
    WHERE payment_amount > 0 AND commission_staff IS NOT NULL
      AND paid_on BETWEEN ${first}::date AND ${last}::date
      AND (${staffId}::text IS NULL OR commission_staff = ${staffId}::text)
    ORDER BY commission_staff, paid_on, reservations.appointment_date, appointment_time`) as (StatementLine & {
    commission_staff: string;
  })[];
}
