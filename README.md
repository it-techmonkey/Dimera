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

## Staff, attendance and commission

- **Staff** (Admin → Staff) is the one list of people. Add an employee with their
  details, weekly day off and commission rates. People who "take appointments"
  appear on the calendar, in the assign menus and on the customer booking form,
  and booking capacity follows the list. Staff are switched off, never deleted;
  someone with upcoming bookings can't be switched off until those are moved.
  The three original people are created by `npm run db:setup`.
- **Attendance** (Admin → Attendance): a daily sheet (present, late, half day,
  absent, on leave, day off, with check-in/out times and notes), a month grid with
  a summary and hours, and a CSV export. Bookings given to someone who is away
  are flagged on the sheet, the booking page and the Overview.
- **Commission** (Admin → Commission): each payment saves who earned it and at
  what rate (their default, or their rate for that type of treatment), so changing
  a rate never changes past months. Monthly overview and per-person statement
  (printable, CSV), plus payouts so the salon can see what is still owed. Money
  collected on a visit nobody was assigned to earns no commission.
- If the staff list can't be read, the site falls back to the original three
  people so customers can still book.
- Needs `npm run db:setup` (adds the staff, attendance and payout tables).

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

- **New website booking:** an alert to the salon (replying writes to the customer)
  and a "request received" email to the customer.
- **Who gets the alert** is set in the dashboard under **Settings** (up to 10
  addresses, each with a "Send test" button). While that list is empty,
  `ADMIN_NOTIFY_EMAIL` is used. Needs `npm run db:setup` (adds the
  `notification_emails` table; safe to repeat).
- Customer replies go to `EMAIL_REPLY_TO`, or else the first alert address.
- **Confirm, decline, cancel or reschedule in the dashboard:** the customer is
  emailed. Undoing a mistake (e.g. completed back to confirmed) sends nothing.
- **Reminder:** `/api/cron/reminders` runs daily at 08:00 Dubai time (see
  `vercel.json`) and emails customers with a confirmed appointment tomorrow, or
  later today. It needs `CRON_SECRET`; Vercel sends it automatically.
- Every email, or failure, is listed in the booking's history. If email is down,
  bookings still save and the dashboard shows a banner.
- Without `RESEND_API_KEY` and `EMAIL_FROM` nothing is sent.

## Customer accounts and loyalty card

Customers sign in with Google at `/account` (an **Account** link sits in the site header). There they see their loyalty card, upcoming appointments, past visits and a phone number they can save.

**Setup (one time):**

1. Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* → type *Web application*.
2. Add these *Authorized redirect URIs*: `https://www.dimerabeauty.com/api/auth/google/callback` (and `http://localhost:3000/api/auth/google/callback` for local testing).
3. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (Vercel env vars), redeploy.
4. Run `npm run db:setup` once (adds the `customers` table; safe to repeat).

Without the two variables the sign-in page says sign-in is not available yet and nothing else breaks.

**How it works**

- Sign-in uses the OAuth authorization-code flow with PKCE, `state` and `nonce`. Only Google accounts with a *verified* email are accepted. The session is a signed, http-only cookie (30 days) using `SESSION_SECRET`.
- A booking belongs to an account when it was made while signed in, **or** when its email matches the account's verified Google email. So earlier bookings appear automatically.
- Customers cannot cancel or reschedule online; the page tells them to call the salon.

**Loyalty card:** 10 stamps per card, one per *completed* visit. The 3rd visit earns 15% off, the 6th 30% off, the 10th a free service; after the 10th a new card starts. The salon applies the reward by hand: the admin booking page and the Payments page show "their 3rd visit, 15% off" so the right amount is entered. The rules live in `lib/loyalty.ts`.

## Price list

The price list lives in `lib/data.ts`:

- `priceMenu`: the categories and bookable treatments (id, name, price). Prices are text, so `"From 20"` or `"Price on consultation"` work.
- `serviceMinutes`: how long each treatment takes. These lengths decide which times can be booked, so the salon should confirm them. Anything missing defaults to 60 minutes.
- `legacyItems`: treatments taken off the list. They can't be booked any more, but earlier bookings keep their name, price and commission category.

When removing a treatment, move it to `legacyItems` (and keep its `serviceMinutes` entry) instead of deleting it, so old bookings, payments and emails still read correctly.
