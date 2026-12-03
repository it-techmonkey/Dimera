import "server-only";
import { getSql } from "@/lib/db";
import type { StaffRow } from "@/lib/roster";
import { salonToday } from "@/lib/time";
import { requireAdmin } from "./auth";

async function adminSql() {
  await requireAdmin();
  return getSql();
}

export type StaffDetails = StaffRow & {
  /** Pending and confirmed bookings from today on that are assigned to them. */
  upcoming: number;
  /** Commission by price-menu group, where it differs from their default. */
  rates: Record<string, string>;
};

const withExtras = async (rows: StaffRow[]): Promise<StaffDetails[]> => {
  const sql = await adminSql();
  const [counts, rates] = await Promise.all([
    sql`
      SELECT stylist, count(*)::int AS n FROM reservations
      WHERE status IN ('pending', 'confirmed') AND appointment_date >= ${salonToday()}::date
      GROUP BY stylist`,
    sql`SELECT staff_id, category, rate::text AS rate FROM staff_category_rates`,
  ]);
  return rows.map((r) => ({
    ...r,
    upcoming: Number(counts.find((c) => c.stylist === r.id)?.n ?? 0),
    rates: Object.fromEntries(
      rates.filter((x) => x.staff_id === r.id).map((x) => [x.category, x.rate as string]),
    ),
  }));
};

const columns = (sql: ReturnType<typeof getSql>) => sql`
  id, name, title, phone, joined_on::text AS joined_on, day_off::int AS day_off,
  bookable, active, commission_rate::text AS commission_rate, sort_order`;

export async function listStaffDetails() {
  const sql = await adminSql();
  const rows = (await sql`
    SELECT ${columns(sql)} FROM staff ORDER BY active DESC, sort_order, name`) as StaffRow[];
  return withExtras(rows);
}

export async function getStaffDetails(id: string) {
  const sql = await adminSql();
  const [row] = (await sql`
    SELECT ${columns(sql)} FROM staff WHERE id = ${id}`) as StaffRow[];
  return row ? (await withExtras([row]))[0] : null;
}

export type StaffInput = {
  name: string;
  title: string | null;
  phone: string | null;
  joined_on: string | null;
  day_off: number | null;
  bookable: boolean;
  active: boolean;
  commission_rate: string;
};

/** A readable, unique id from the name; it never changes when the name does. */
async function freshId(name: string) {
  const sql = await adminSql();
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 30) || `staff-${Math.random().toString(36).slice(2, 6)}`;
  for (let i = 0; i < 50; i++) {
    const id = i === 0 ? base : `${base}-${i + 1}`;
    // "any" means "nobody chosen" on bookings, so it can't be a person.
    if (id === "any") continue;
    const [taken] = await sql`SELECT 1 FROM staff WHERE id = ${id}`;
    if (!taken) return id;
  }
  return `${base}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function createStaff(
  input: StaffInput,
  rates: Record<string, string>,
) {
  const sql = await adminSql();
  const id = await freshId(input.name);
  const [{ next }] = await sql`SELECT coalesce(max(sort_order), 0) + 1 AS next FROM staff`;
  await sql.transaction([
    sql`
      INSERT INTO staff (id, name, title, phone, joined_on, day_off, bookable, active,
                         commission_rate, sort_order)
      VALUES (${id}, ${input.name}, ${input.title}, ${input.phone}, ${input.joined_on}::date,
              ${input.day_off}::smallint, ${input.bookable}, ${input.active},
              ${input.commission_rate}::numeric, ${next}::int)`,
    ...Object.entries(rates).map(
      ([category, rate]) => sql`
        INSERT INTO staff_category_rates (staff_id, category, rate)
        VALUES (${id}, ${category}, ${rate}::numeric)`,
    ),
  ]);
  return id;
}

/** False when nobody has that id. */
export async function updateStaff(
  id: string,
  input: StaffInput,
  rates: Record<string, string>,
) {
  const sql = await adminSql();
  const results = await sql.transaction([
    sql`
      UPDATE staff SET name = ${input.name}, title = ${input.title}, phone = ${input.phone},
        joined_on = ${input.joined_on}::date, day_off = ${input.day_off}::smallint,
        bookable = ${input.bookable}, active = ${input.active},
        commission_rate = ${input.commission_rate}::numeric
      WHERE id = ${id} RETURNING id`,
    sql`DELETE FROM staff_category_rates WHERE staff_id = ${id}`,
    ...Object.entries(rates).map(
      ([category, rate]) => sql`
        INSERT INTO staff_category_rates (staff_id, category, rate)
        VALUES (${id}, ${category}, ${rate}::numeric)`,
    ),
  ]);
  return (results[0] as unknown[]).length > 0;
}
