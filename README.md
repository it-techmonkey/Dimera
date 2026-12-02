# Dimera

Website, booking requests and admin dashboard for the Dimera salon (Next.js and
Neon Postgres).

## Setup

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in every value.
3. Run `npm run db:setup` to create or upgrade the database. It keeps existing
   bookings and is safe to run again.
4. Run `npm run dev`. The site is at http://localhost:3000 and the dashboard is
   at http://localhost:3000/admin.

## Deploying

Add the same variables to the hosting project (e.g. Vercel). Run
`npm run db:setup` against the production database **before** deploying code
that changes `scripts/setup-db.mjs`.

## Admin dashboard

- The salon shares one password, `ADMIN_PASSWORD`. Changing it, or
  `SESSION_SECRET`, signs everyone out. Sessions last 7 days.
- Five failed sign-ins from one address block it for 15 minutes.
- Every query in `lib/admin/bookings.ts` checks the session itself. Keep it that
  way when adding more: layouts alone don't protect data.
- Booking statuses and the allowed moves between them are in `lib/bookings.ts`.

## Payments

- Admin → **Payments**. Staff record what was collected for a visit: the amount
  in AED, how it was paid (cash, card, bank transfer, other, or "No charge") and
  the day it was collected. It is stored on the booking (`payment_amount`,
  `payment_method`, `paid_on`).
- The page shows collected today, this week and in the chosen month, a split by
  payment method, the visits **awaiting payment** (confirmed or completed, already
  happened, nothing recorded) and a month list with a total and CSV export.
- Menu prices are ranges or "from" prices, so the amount is always typed in; a
  single list price is suggested.
- Recording a payment for a confirmed visit that has happened can also mark it
  completed (ticked by default).
- A paid booking cannot be cancelled, declined or sent back to a request until
  its payment is removed (refund the customer first), and cannot be deleted.
- Needs `npm run db:setup` (adds three columns; safe to repeat).

## Team assignment

- The team is `stylists` in `lib/data.ts` (Joy, Alexi, Monzour). Add or rename
  people there: booking capacity follows the list.
- Every booking is "assigned to" a team member, or "Unassigned". A customer who
  picks a person is assigned to them; "No preference" arrives unassigned.
- The dashboard assigns from the Overview (new requests), the booking page, and
  the new/edit booking form. It warns if that person is already busy.
- **Confirming needs a named person**, so the customer's confirmation always
  says who they will see. Pending requests may stay unassigned.
- Reassigning a confirmed booking emails the customer the new details. Every
  assignment is recorded in the booking's history.
- The assignee shows on the calendar, in the Bookings list and CSV, and in
  every customer email.
- Old bookings made under the former placeholder names show as "Amira
  (former)" etc. (`formerTeam`) and just need someone assigned.
- No database change: the existing `stylist` column holds the person.

## Double-booking protection

- Each treatment has a length (`serviceMinutes` in `lib/data.ts`) and the salon
  closes at `salonCloses`. **Both are provisional: confirm them with the salon.**
- A booking holds its artisan's time while it is new, confirmed or completed.
  Cancelled, declined and no-show bookings free it.
- Customers only see free times, and only free artisans. A request is refused
  if its artisan overlaps another booking, or if it would leave a "No
  preference" visit with nobody free for all of it. The rule is `checkSlot` in
  `lib/availability.ts`.
- A request is saved only if the day hasn't changed since it was checked, while
  holding a per-day lock (`insertIfFree` in `lib/slots.ts`), so simultaneous
  requests can't both win. Others retry rather than queue for the lock.
- The dashboard can still deliberately double-book: it warns, and "Save anyway"
  overrides. Overlaps are outlined in red on the calendar.
- Run `npm run db:setup` before deploying: it adds the `duration_min` column.

## Emails

Sent through [Resend](https://resend.com), using the settings in `.env.example`.

- **New website booking:** an alert to `ADMIN_NOTIFY_EMAIL` (replying writes to the
  customer) and a "request received" email to the customer.
- **Confirm, decline, cancel or reschedule in the dashboard:** the customer is
  emailed. Undoing a mistake (e.g. completed back to confirmed) sends nothing.
- **Reminder:** `/api/cron/reminders` runs daily at 08:00 Dubai time (see
  `vercel.json`) and emails customers with a confirmed appointment tomorrow, or
  later today. It needs `CRON_SECRET`; Vercel sends it automatically.
- Every email, or failure, is listed in the booking's history. If email is down,
  bookings still save and the dashboard shows a banner.
- Without `RESEND_API_KEY` and `EMAIL_FROM` nothing is sent.
