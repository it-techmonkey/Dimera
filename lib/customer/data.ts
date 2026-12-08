import "server-only";
import { bookingColumns, getSql } from "@/lib/db";
import type { Booking } from "@/lib/bookings";
import type { Customer } from "./auth";
import type { GoogleProfile } from "./google";

/** Creates the account on first sign-in, and refreshes name and picture after that. */
/** Creates or refreshes the customer; `created` is true for a new account. */
export async function upsertCustomer(p: GoogleProfile) {
  const sql = getSql();
  const [row] = await sql`
    INSERT INTO customers (google_sub, email, name, picture)
    VALUES (${p.sub}, ${p.email}, ${p.name}, ${p.picture})
    ON CONFLICT (google_sub) DO UPDATE SET
      email = EXCLUDED.email, name = EXCLUDED.name, picture = EXCLUDED.picture,
      last_login_at = now()
    RETURNING id, (xmax = 0) AS created`;
  return { id: row.id as string, created: row.created === true };
}

/**
 * Everything booked by this person: bookings made while signed in, and any
 * earlier booking (website or phone) under the same verified email.
 */
export async function listMyBookings(c: Customer) {
  const sql = getSql();
  return (await sql`
    SELECT ${bookingColumns(sql)} FROM reservations
    WHERE customer_id = ${c.id}::uuid OR lower(email) = lower(${c.email}::text)
    ORDER BY reservations.appointment_date DESC, appointment_time DESC
    LIMIT 300`) as Booking[];
}

export async function savePhone(customerId: string, phone: string | null) {
  const sql = getSql();
  const rows = await sql`
    UPDATE customers SET phone = ${phone} WHERE id = ${customerId}::uuid RETURNING id`;
  return rows.length > 0;
}
