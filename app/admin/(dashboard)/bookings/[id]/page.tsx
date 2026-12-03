import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DeleteButton from "@/components/admin/DeleteButton";
import AssignControl from "@/components/admin/AssignControl";
import NotesForm from "@/components/admin/NotesForm";
import PaymentForm from "@/components/admin/PaymentForm";
import ResendEmailButton from "@/components/admin/ResendEmailButton";
import StatusActions from "@/components/admin/StatusActions";
import { BookingsTable, PaymentBadge, StatusBadge } from "@/components/admin/ui";
import { getBooking, getBookingContext } from "@/lib/admin/bookings";
import { getAbsenceConflicts } from "@/lib/admin/attendance";
import { loyaltyNote, loyaltyVisits } from "@/lib/admin/loyalty";
import { fromMinutes, toMinutes } from "@/lib/availability";
import { emailConfigured } from "@/lib/email/send";
import { kindForStatus } from "@/lib/email/notify";
import { getRoster } from "@/lib/staff";
import type { Roster } from "@/lib/roster";
import {
  canDelete,
  nextStatuses,
  serviceName,
  whatsappNumber,
  type Booking,
} from "@/lib/bookings";
import {
  canTakePayment,
  formatAed,
  listPrice,
  methodLabels,
  visitHasHappened,
  type PaymentMethod,
} from "@/lib/payments";
import { formatDate, formatShortDate, formatTimestamp, salonToday } from "@/lib/time";

export const metadata: Metadata = { title: "Booking" };

/** A ready-to-send message that matches where the booking stands. */
function draftMessage(b: Booking, roster: Roster) {
  const visit = `${serviceName(b.service)}${roster.isAssigned(b.stylist) ? ` with ${roster.name(b.stylist)}` : ""} on ${formatDate(b.appointment_date)} at ${b.appointment_time}`;
  const hello = `Hello ${b.name.split(" ")[0]}, this is Dimera.`;
  switch (b.status) {
    case "pending":
      return `${hello} Thank you for your request for ${visit}.`;
    case "confirmed":
      return `${hello} Your appointment is confirmed: ${visit}. We look forward to seeing you.`;
    case "declined":
      return `${hello} Unfortunately we can't offer ${visit}. Would another time suit you?`;
    case "cancelled":
      return `${hello} Your appointment for ${visit} has been cancelled.`;
    default:
      return hello;
  }
}

export default async function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const booking = await getBooking((await params).id);
  if (!booking) notFound();

  const { events, history, conflicts } = await getBookingContext(booking);
  const roster = await getRoster();
  const loyalty = loyaltyNote(
    (await loyaltyVisits([booking.id])).get(booking.id),
  );
  const { clashes } = conflicts;
  const options = nextStatuses(
    booking.status,
    booking.appointment_date,
    salonToday(),
  );
  const message = encodeURIComponent(draftMessage(booking, roster));
  const holdsTime =
    booking.status === "pending" || booking.status === "confirmed";
  const showClash = holdsTime && clashes.length > 0;
  const showFull = holdsTime && conflicts.full;
  const away =
    holdsTime &&
    (await getAbsenceConflicts(booking.appointment_date)).some(
      (b) => b.id === booking.id,
    );

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">{booking.name}</h1>
        <StatusBadge status={booking.status} />
      </div>

      {away && (
        <div role="status" className="adm-alert adm-alert-warn">
          {roster.name(booking.stylist)} is marked as away on this day (absent, on
          leave or day off).{" "}
          <Link href={`/admin/attendance?date=${booking.appointment_date}`} className="adm-link">
            See attendance
          </Link>
          . Reassign this booking or change their attendance.
        </div>
      )}

      {showClash && (
        <div className="adm-alert adm-alert-warn">
          {roster.name(booking.stylist)} is also booked during this visit:{" "}
          {clashes.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ", "}
              <Link href={`/admin/bookings/${c.id}`} className="adm-link">
                {c.name} ({serviceName(c.service)})
              </Link>
            </span>
          ))}
        </div>
      )}

      {showFull && (
        <div className="adm-alert adm-alert-warn">
          There aren&rsquo;t enough free team members to cover this visit and
          every booking around it. Move one of them or change who it is
          assigned to.
        </div>
      )}

      <div className="adm-columns">
        <div className="adm-list">
          <section className="adm-card">
            <h2 className="adm-heading">Appointment</h2>
            <dl className="adm-details">
              <dt>Service</dt>
              <dd>{serviceName(booking.service)}</dd>
              <dt>Date</dt>
              <dd>
                {formatDate(booking.appointment_date)}{" "}
                {booking.appointment_date.slice(0, 4)}
              </dd>
              <dt>Time</dt>
              <dd>
                {booking.appointment_time}–
                {fromMinutes(
                  toMinutes(booking.appointment_time) + booking.duration_min,
                )}{" "}
                ({booking.duration_min} min)
              </dd>
              <dt>Assigned to</dt>
              <dd>
                <AssignControl
                  id={booking.id}
                  current={booking.stylist}
                  currentLabel={roster.name(booking.stylist)}
                  canUnassign={booking.status === "pending"}
                  team={roster.choices(false)}
                  compact
                />
              </dd>
              <dt>Customer notes</dt>
              <dd className="adm-prewrap">{booking.notes || "None"}</dd>
            </dl>
            <StatusActions
              id={booking.id}
              status={booking.status}
              options={options}
              canConfirm={roster.isAssigned(booking.stylist)}
            />
            <div className="adm-actions">
              <Link href={`/admin/bookings/${booking.id}/edit`} className="adm-btn">
                Edit or reschedule
              </Link>
              <Link
                href={`/admin/calendar?date=${booking.appointment_date}`}
                className="adm-btn"
              >
                See that day
              </Link>
            </div>
          </section>

          <section className="adm-card" id="payment">
            <div className="adm-row">
              <h2 className="adm-heading">Payment</h2>
              <PaymentBadge b={booking} />
            </div>
            {booking.payment_amount !== null && (
              <p>
                {booking.payment_method === "waived"
                  ? "Marked as no charge"
                  : `Collected ${formatAed(booking.payment_amount)} by ${(methodLabels[booking.payment_method as PaymentMethod] ?? booking.payment_method ?? "").toLowerCase()}`}
                {booking.paid_on && ` on ${formatShortDate(booking.paid_on)}`}
              </p>
            )}
            {canTakePayment(booking.status) ? (
              <PaymentForm
                id={booking.id}
                current={
                  booking.payment_amount !== null && booking.payment_method && booking.paid_on
                    ? {
                        amount: booking.payment_amount,
                        method: booking.payment_method,
                        paid_on: booking.paid_on,
                      }
                    : null
                }
                loyalty={loyalty}
                suggested={listPrice(booking.service).suggested}
                hint={listPrice(booking.service).hint}
                today={salonToday()}
                canComplete={
                  booking.status === "confirmed" &&
                  visitHasHappened(booking.appointment_date, booking.appointment_time)
                }
              />
            ) : (
              <p className="adm-muted">
                {booking.status === "pending"
                  ? "Payments can be recorded once the booking is confirmed."
                  : "Payments can't be recorded for a cancelled or declined booking."}
              </p>
            )}
          </section>

          <section className="adm-card">
            <h2 className="adm-heading">Customer</h2>
            <dl className="adm-details">
              <dt>Phone</dt>
              <dd>{booking.phone}</dd>
              <dt>Email</dt>
              <dd>{booking.email || "Not given"}</dd>
            </dl>
            <p className="adm-muted">
              {emailConfigured()
                ? "Customers are emailed automatically when you confirm, decline, cancel or reschedule, and the day before. Every email appears in the history."
                : "Email is not set up yet, so customers are not emailed. WhatsApp and Email below open a message for you to send yourself."}
            </p>
            <div className="adm-actions">
              <a
                href={`https://wa.me/${whatsappNumber(booking.phone)}?text=${message}`}
                target="_blank"
                rel="noreferrer"
                className="adm-btn"
              >
                WhatsApp
              </a>
              <a
                href={`tel:${booking.phone.replace(/[^\d+]/g, "")}`}
                className="adm-btn"
              >
                Call
              </a>
              {booking.email && emailConfigured() && kindForStatus(booking.status) && (
                <ResendEmailButton id={booking.id} />
              )}
              {booking.email && (
                <a
                  href={`mailto:${encodeURIComponent(booking.email)}?subject=${encodeURIComponent("Your Dimera appointment")}&body=${message}`}
                  className="adm-btn"
                >
                  Email
                </a>
              )}
            </div>
          </section>
        </div>

        <div className="adm-list">
          <section className="adm-card">
            <h2 className="adm-heading">Private notes</h2>
            <NotesForm
              key={booking.id}
              id={booking.id}
              notes={booking.admin_notes}
            />
          </section>

          <section className="adm-card">
            <h2 className="adm-heading">History</h2>
            <ol className="adm-timeline">
              {events.map((event) => (
                <li key={event.id}>
                  {event.message}
                  <span className="adm-sub">
                    {formatTimestamp(event.created_at)}
                  </span>
                </li>
              ))}
              {booking.source === "website" && (
                <li>
                  Requested on the website
                  <span className="adm-sub">
                    {formatTimestamp(booking.created_at)}
                  </span>
                </li>
              )}
            </ol>
          </section>

          {canDelete(booking.status) && (
            <section className="adm-card">
              <h2 className="adm-heading">Delete</h2>
              <p className="adm-muted">
                For spam, or when a customer asks for their details to be
                removed.
              </p>
              <DeleteButton id={booking.id} />
            </section>
          )}
        </div>
      </div>

      {history.length > 0 && (
        <section>
          <h2 className="adm-heading">Other bookings from this number</h2>
          <BookingsTable rows={history} roster={roster} />
        </section>
      )}
    </>
  );
}
