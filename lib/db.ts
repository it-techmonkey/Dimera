import { neon } from "@neondatabase/serverless";

/** Neon (Postgres) client. Reads DATABASE_URL at call time so a missing value fails loudly. */
export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}

/** The booking columns. Dates and times are read as text: the driver would
 * otherwise turn them into server-timezone Date objects, which can shift the day. */
export const bookingColumns = (sql: ReturnType<typeof getSql>) => sql`
  id, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
  service, stylist, appointment_date::text AS appointment_date, appointment_time,
  name, email, phone, notes, admin_notes, source, status, duration_min,
  payment_amount::text AS payment_amount, payment_method, paid_on::text AS paid_on`;
