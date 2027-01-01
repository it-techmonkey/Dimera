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

// Staff: who works at the salon, attendance, and commission.
await sql`
  CREATE TABLE IF NOT EXISTS staff (
    id              text PRIMARY KEY,
    name            text NOT NULL,
    title           text,
    phone           text,
    joined_on       date,
    day_off         smallint,
    bookable        boolean NOT NULL DEFAULT true,
    active          boolean NOT NULL DEFAULT true,
    commission_rate numeric(5,2) NOT NULL DEFAULT 0,
    sort_order      integer NOT NULL DEFAULT 0,
    created_at      timestamptz NOT NULL DEFAULT now()
  )
`;
// The original team. Their ids match the bookings already in the database.
await sql`
  INSERT INTO staff (id, name, title, bookable, sort_order) VALUES
    ('joy', 'Joy', 'Dimera team', true, 1),
    ('alexi', 'Alexi', 'Dimera team', true, 2),
    ('monzour', 'Monzour', 'Dimera team', true, 3)
  ON CONFLICT (id) DO NOTHING
`;
await sql`
  CREATE TABLE IF NOT EXISTS staff_category_rates (
    staff_id text NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    category text NOT NULL,
    rate     numeric(5,2) NOT NULL,
    PRIMARY KEY (staff_id, category)
  )
`;
await sql`
  CREATE TABLE IF NOT EXISTS attendance (
    staff_id   text NOT NULL REFERENCES staff (id) ON DELETE CASCADE,
    day        date NOT NULL,
    status     text NOT NULL,
    check_in   text,
    check_out  text,
    note       text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (staff_id, day)
  )
`;
// Commission: the person and rate are saved with each payment, so changing a
// rate later never rewrites past months.
await sql`
  ALTER TABLE reservations
    ADD COLUMN IF NOT EXISTS commission_staff text,
    ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2)
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservations_commission_idx
  ON reservations (commission_staff, paid_on) WHERE payment_amount IS NOT NULL
`;
await sql`
  CREATE TABLE IF NOT EXISTS commission_payouts (
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    staff_id text NOT NULL REFERENCES staff (id),
    month    text NOT NULL,
    amount   numeric(10,2) NOT NULL,
    paid_on  date NOT NULL,
    note     text,
    created_at timestamptz NOT NULL DEFAULT now()
  )
`;
await sql`
  CREATE INDEX IF NOT EXISTS commission_payouts_idx
  ON commission_payouts (staff_id, month)
`;
// Payments recorded before commission existed: credit the person who did the visit.
await sql`
  UPDATE reservations r
  SET commission_staff = r.stylist, commission_rate = s.commission_rate
  FROM staff s
  WHERE r.payment_amount IS NOT NULL AND r.commission_staff IS NULL AND s.id = r.stylist
`;

// Customer accounts (sign in with Google). Bookings are linked to an account by
// the account's verified email, and by customer_id for bookings made while signed in.
await sql`
  CREATE TABLE IF NOT EXISTS customers (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    google_sub    text NOT NULL UNIQUE,
    email         text NOT NULL,
    name          text,
    picture       text,
    phone         text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    last_login_at timestamptz NOT NULL DEFAULT now()
  )
`;
await sql`CREATE INDEX IF NOT EXISTS customers_email_idx ON customers (lower(email))`;
await sql`
  ALTER TABLE reservations
    ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES customers (id) ON DELETE SET NULL
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservations_customer_idx
  ON reservations (customer_id) WHERE customer_id IS NOT NULL
`;
await sql`
  CREATE INDEX IF NOT EXISTS reservations_email_idx
  ON reservations (lower(email)) WHERE email IS NOT NULL
`;

// Who is emailed about new website bookings (dashboard, Settings). Kept in lower case.
await sql`
  CREATE TABLE IF NOT EXISTS notification_emails (
    email      text PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now()
  )
`;

const [{ count }] = await sql`SELECT count(*)::int AS count FROM reservations`;
console.log(`Database is ready (${count} reservations).`);
