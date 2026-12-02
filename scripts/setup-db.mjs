// Database setup and upgrades (safe to re-run): npm run db:setup
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set (expected in .env.local).");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

await sql`
  CREATE TABLE IF NOT EXISTS reservations (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at       timestamptz NOT NULL DEFAULT now(),
    service          text NOT NULL,
    stylist          text NOT NULL,
    appointment_date date NOT NULL,
    appointment_time text NOT NULL,
    name             text NOT NULL,
    email            text NOT NULL,
    phone            text NOT NULL,
    notes            text,
    status           text NOT NULL DEFAULT 'pending'
  )
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservations_slot_idx
  ON reservations (appointment_date, appointment_time)
`;

// Admin dashboard. Phone and walk-in bookings may not have an email.
await sql`ALTER TABLE reservations ALTER COLUMN email DROP NOT NULL`;
await sql`
  ALTER TABLE reservations
    ADD COLUMN IF NOT EXISTS admin_notes text,
    ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'website',
    ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
    ADD COLUMN IF NOT EXISTS duration_min integer NOT NULL DEFAULT 60
`;
// Payments: the amount collected for a visit, how, and the day it was collected.
await sql`
  ALTER TABLE reservations
    ADD COLUMN IF NOT EXISTS payment_amount numeric(10,2),
    ADD COLUMN IF NOT EXISTS payment_method text,
    ADD COLUMN IF NOT EXISTS paid_on date
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservations_paid_on_idx
  ON reservations (paid_on) WHERE payment_amount IS NOT NULL
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservations_status_idx
  ON reservations (status, created_at)
`;
await sql`
  CREATE TABLE IF NOT EXISTS reservation_events (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reservation_id uuid NOT NULL REFERENCES reservations (id) ON DELETE CASCADE,
    created_at     timestamptz NOT NULL DEFAULT now(),
    message        text NOT NULL
  )
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservation_events_reservation_idx
  ON reservation_events (reservation_id, created_at)
`;
// Failed admin sign-ins, used to slow down password guessing.
await sql`
  CREATE TABLE IF NOT EXISTS admin_login_attempts (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client     text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )
`;
await sql`
  CREATE INDEX IF NOT EXISTS admin_login_attempts_client_idx
  ON admin_login_attempts (client, created_at)
`;

const [{ count }] = await sql`SELECT count(*)::int AS count FROM reservations`;
console.log(`Database is ready (${count} reservations).`);
