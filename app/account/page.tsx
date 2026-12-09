import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoyaltyCard from "@/components/account/LoyaltyCard";
import PhoneForm from "@/components/account/PhoneForm";
import { fromMinutes, toMinutes } from "@/lib/availability";
import { serviceName, type Booking } from "@/lib/bookings";
import { contact, findTreatment, formatPrice, offerPrice } from "@/lib/data";
import { calendarLink } from "@/lib/email/templates";
import { getCustomer } from "@/lib/customer/auth";
import { listMyBookings } from "@/lib/customer/data";
import { cardSize, cardState, ordinal, rewardForVisit, rewards } from "@/lib/loyalty";
import { formatAed, visitHasHappened } from "@/lib/payments";
import { getRoster } from "@/lib/staff";

export const metadata: Metadata = { title: "My account" };

const statusText: Record<string, { label: string; tone: string }> = {
  pending: { label: "Awaiting confirmation", tone: "wait" },
  confirmed: { label: "Confirmed", tone: "ok" },
  completed: { label: "Completed", tone: "done" },
  cancelled: { label: "Cancelled", tone: "off" },
  declined: { label: "We couldn’t offer this time", tone: "off" },
  no_show: { label: "Missed", tone: "off" },
};

const monthShort = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" });
const weekday = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long" });

export default async function AccountPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/account/signin");

  const [bookings, roster] = await Promise.all([listMyBookings(customer), getRoster()]);
  const isUpcoming = (b: Booking) =>
    (b.status === "pending" || b.status === "confirmed") &&
    !visitHasHappened(b.appointment_date, b.appointment_time);
  const upcoming = bookings.filter(isUpcoming).reverse();
  const history = bookings.filter((b) => !isUpcoming(b));

  // Each completed visit takes the next place on the card, oldest first.
  const completed = bookings
    .filter((b) => b.status === "completed")
    .sort((a, b) =>
      `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`),
    );
  const visitNumber = new Map(completed.map((b, i) => [b.id, i + 1]));
  const loyalty = cardState(completed.length);
  const firstName = (customer.name ?? "").split(" ")[0] || "there";

  const Item = ({ b, past }: { b: Booking; past: boolean }) => {
    const s = statusText[b.status] ?? { label: b.status, tone: "off" };
    // A visit that has passed but was never closed isn't "confirmed" any more.
    const label =
      past && (b.status === "confirmed" || b.status === "pending")
        ? { label: b.status === "pending" ? "Not confirmed" : "Appointment date passed", tone: "off" }
        : s;
    const end = fromMinutes(toMinutes(b.appointment_time) + b.duration_min);
    const visit = visitNumber.get(b.id);
    const reward = visit ? rewardForVisit(visit) : null;
    const price = findTreatment(b.service)?.price;
    return (
      <li className="acct-booking">
        <div className="acct-date" aria-hidden="true">
          <strong>{Number(b.appointment_date.slice(8))}</strong>
          <span>{monthShort(b.appointment_date)}</span>
        </div>
        <div className="acct-info">
          <h3>{serviceName(b.service)}</h3>
          <p>
            {weekday(b.appointment_date)} {Number(b.appointment_date.slice(8))} {monthShort(b.appointment_date)}{" "}
            {b.appointment_date.slice(0, 4)} · {b.appointment_time}–{end}
          </p>
          <p>With {roster.customerName(b.stylist)}</p>
          <p className="acct-tags">
            <span className={`acct-status acct-status-${label.tone}`}>{label.label}</span>
            {b.status === "completed" && b.payment_amount !== null && b.payment_method !== "waived" && (
              <span className="acct-tag">Paid {formatAed(b.payment_amount)}</span>
            )}
            {visit && <span className="acct-tag">Visit {visit}</span>}
            {reward && <span className="acct-tag acct-tag-gold">Reward: {reward.label}</span>}
            {!past && price && <span className="acct-tag">{formatPrice(offerPrice(price) ?? price)}</span>}
          </p>
          {b.notes && <p className="acct-note">Your note: {b.notes}</p>}
        </div>
        <div className="acct-actions">
          {!past && b.status === "confirmed" && (
            <a href={calendarLink(b)} target="_blank" rel="noreferrer" className="acct-btn acct-btn-ghost">
              Add to calendar
            </a>
          )}
          {past && (
            <Link href={`/?service=${b.service}`} className="acct-btn acct-btn-ghost">
              Book again
            </Link>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <header className="acct-header">
        <Link href="/" className="acct-mark">
          Dimera<span>.</span>
        </Link>
        <div className="acct-header-actions">
          <Link href="/?reserve=1" className="acct-btn">
            Book an appointment
          </Link>
          <form method="post" action="/api/auth/logout">
            <button type="submit" className="acct-btn acct-btn-ghost">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="acct-main">
        <section className="acct-hello">
          {customer.picture && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={customer.picture} alt="" width={64} height={64} referrerPolicy="no-referrer" className="acct-avatar" />
          )}
          <div>
            <p className="acct-eyebrow">Your account</p>
            <h1 className="acct-title">Hello, {firstName}</h1>
            <p className="acct-muted">{customer.email}</p>
          </div>
        </section>

        <section aria-labelledby="loyalty-title" className="acct-section">
          <h2 id="loyalty-title" className="acct-h2">
            Your loyalty card
          </h2>
          <LoyaltyCard completed={completed.length} />
          <div className="acct-loyalty-text">
            <p className="acct-big">
              {loyalty.completed === 0
                ? "Your card is ready"
                : `${loyalty.stamps} of ${cardSize} stamps${loyalty.full ? ": card complete" : ""}`}
            </p>
            <p>
              {loyalty.completed === 0 ? (
                <>
                  Every completed visit earns a stamp. Your {ordinal(loyalty.next.at)} visit
                  gets {loyalty.next.label.toLowerCase()}.
                </>
              ) : loyalty.full ? (
                <>
                  Well done: you&rsquo;ve filled card {loyalty.cardNumber}. Your next visit starts
                  a new card, and your {ordinal(loyalty.next.at)} visit on it gets{" "}
                  {loyalty.next.label.toLowerCase()}.
                </>
              ) : loyalty.visitsAway === 1 ? (
                <>
                  Your <strong>next visit</strong> earns <strong>{loyalty.next.label.toLowerCase()}</strong>.
                </>
              ) : (
                <>
                  {loyalty.visitsAway - 1} more {loyalty.visitsAway - 1 === 1 ? "visit" : "visits"}, then your{" "}
                  {ordinal(loyalty.next.at)} visit gets <strong>{loyalty.next.label.toLowerCase()}</strong>.
                </>
              )}
            </p>
            <ul className="acct-rewards">
              {rewards.map((r) => {
                const earned = loyalty.full || loyalty.stamps >= r.at;
                const isNext = !earned && r.at === loyalty.next.at;
                const state = earned ? "is-earned" : isNext ? "is-next" : "";
                return (
                  <li key={r.at} className={`acct-reward ${state}`}>
                    <span className="acct-reward-visit">{ordinal(r.at)} visit</span>
                    <strong>{r.label}</strong>
                    <span className="acct-reward-state">
                      {earned ? "Earned ✓" : isNext ? `${r.at - loyalty.stamps} to go` : "Locked"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <ol className="acct-how">
              <li>Visit us. Every completed appointment adds one stamp to your card.</li>
              <li>Reach your 3rd, 6th and 10th visit to unlock a reward.</li>
              <li>Tell us at the desk. We apply your reward when you pay for that visit.</li>
            </ol>
            <p className="acct-fine">
              A visit counts once it is completed. Your reward is applied by the salon when
              you pay for that visit, and a new card starts after the {ordinal(cardSize)}.
              {loyalty.cardNumber > 1 && ` You are on card ${loyalty.cardNumber}.`}
            </p>
          </div>
        </section>

        <section aria-labelledby="upcoming-title" className="acct-section">
          <h2 id="upcoming-title" className="acct-h2">
            Upcoming appointments
          </h2>
          {upcoming.length === 0 ? (
            <div className="acct-empty">
              <p>You have nothing booked at the moment.</p>
              <Link href="/?reserve=1" className="acct-btn">
                Book an appointment
              </Link>
            </div>
          ) : (
            <>
              <ul className="acct-list">
                {upcoming.map((b) => (
                  <Item key={b.id} b={b} past={false} />
                ))}
              </ul>
              <p className="acct-fine">
                Need to change or cancel? Message us on{" "}
                <a href={contact.whatsappHref} target="_blank" rel="noreferrer" className="acct-link">
                  WhatsApp {contact.whatsapp}
                </a>{" "}
                or call{" "}
                <a href={contact.phoneHref} className="acct-link">
                  {contact.phone}
                </a>
                .
              </p>
            </>
          )}
        </section>

        <section aria-labelledby="history-title" className="acct-section">
          <h2 id="history-title" className="acct-h2">
            Your visits
          </h2>
          {history.length === 0 ? (
            <p className="acct-muted">Your past visits will appear here.</p>
          ) : (
            <ul className="acct-list">
              {history.map((b) => (
                <Item key={b.id} b={b} past />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="details-title" className="acct-section">
          <h2 id="details-title" className="acct-h2">
            Your details
          </h2>
          <dl className="acct-details">
            <dt>Name</dt>
            <dd>{customer.name ?? "–"}</dd>
            <dt>Email</dt>
            <dd>{customer.email}</dd>
          </dl>
          <p className="acct-fine">Name and email come from your Google account.</p>
          <PhoneForm phone={customer.phone ?? ""} />
        </section>
      </main>

      <footer className="acct-footer">
        <p>
          {contact.address.join(", ")} · {contact.phone}
        </p>
      </footer>
    </>
  );
}
