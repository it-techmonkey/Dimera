import type { Metadata } from "next";
import Link from "next/link";
import AutoRefresh from "@/components/admin/AutoRefresh";
import PaymentForm from "@/components/admin/PaymentForm";
import { Assignee, StatusBadge } from "@/components/admin/ui";
import { firstParam, type SearchParams } from "@/lib/admin/bookings";
import { loyaltyNote, loyaltyVisits } from "@/lib/admin/loyalty";
import { getPaymentsOverview } from "@/lib/admin/payments";
import { serviceName } from "@/lib/bookings";
import { getRoster } from "@/lib/staff";
import {
  formatAed,
  listPrice,
  methodLabels,
  type PaymentMethod,
} from "@/lib/payments";
import {
  formatShortDate,
  monthLabel,
  parseMonth,
  salonMonth,
  shiftMonth,
} from "@/lib/time";

export const metadata: Metadata = { title: "Payments" };

const method = (m: string | null) =>
  methodLabels[m as PaymentMethod] ?? m ?? "";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const month = parseMonth(firstParam((await searchParams).month));
  const o = await getPaymentsOverview(month);
  const roster = await getRoster();
  const visits = await loyaltyVisits(o.awaiting.map((b) => b.id));
  const current = salonMonth();
  const link = (m: string) => `/admin/payments?month=${m}`;
  const takings = o.payments.filter((p) => p.payment_method !== "waived");

  return (
    <>
      <AutoRefresh />
      <div className="adm-row">
        <h1 className="adm-title">Payments</h1>
        <a
          href={`/admin/payments-export?month=${month}`}
          className="adm-btn"
          download
        >
          Export {monthLabel(month)} (CSV)
        </a>
      </div>

      <ul className="adm-stats">
        <li className="adm-card adm-stat">
          <strong>{formatAed(o.collectedToday)}</strong>
          <span>Collected today</span>
        </li>
        <li className="adm-card adm-stat">
          <strong>{formatAed(o.collectedWeek)}</strong>
          <span>Collected this week</span>
        </li>
        <li className="adm-card adm-stat">
          <strong>{formatAed(o.collectedMonth)}</strong>
          <span>
            Collected in {monthLabel(month)}
            {o.paidVisits > 0 &&
              ` · ${o.paidVisits} ${o.paidVisits === 1 ? "visit" : "visits"}`}
          </span>
        </li>
        <li>
          <a
            href="#awaiting"
            className={`adm-card adm-stat ${o.awaitingCount > 0 ? "adm-stat-warn" : ""}`}
          >
            <strong>{o.awaitingCount}</strong>
            <span>
              {o.awaitingCount === 1 ? "Visit" : "Visits"} awaiting payment
            </span>
          </a>
        </li>
      </ul>

      <div className="adm-card adm-cal-toolbar">
        <div className="adm-actions" role="group" aria-label="Month">
          <Link href={link(shiftMonth(month, -1))} className="adm-btn">
            Previous month
          </Link>
          <strong className="adm-month">{monthLabel(month)}</strong>
          <Link href={link(shiftMonth(month, 1))} className="adm-btn">
            Next month
          </Link>
        </div>
        {month !== current && (
          <Link href={link(current)} className="adm-btn">
            This month
          </Link>
        )}
      </div>

      {o.byMethod.some((m) => m.method !== "waived") && (
        <ul className="adm-methods" aria-label={`How ${monthLabel(month)} was paid`}>
          {o.byMethod
            .filter((m) => m.method !== "waived")
            .map((m) => (
              <li key={m.method}>
                <span>{method(m.method)}</span>
                <strong>{formatAed(m.total)}</strong>
                <span className="adm-muted">
                  {m.count} {m.count === 1 ? "payment" : "payments"}
                </span>
              </li>
            ))}
        </ul>
      )}

      <section id="awaiting">
        <h2 className="adm-heading">
          Awaiting payment{o.awaitingCount > 0 && ` (${o.awaitingCount})`}
        </h2>
        <p className="adm-muted adm-gap">
          Visits that have taken place with no payment recorded. Enter what was
          collected, or choose &ldquo;No charge&rdquo; for a free visit.
        </p>
        {o.awaiting.length === 0 ? (
          <p className="adm-empty">Everything that has happened is accounted for.</p>
        ) : (
          <ul className="adm-list">
            {o.awaiting.map((b) => {
              const price = listPrice(b.service);
              return (
                <li key={b.id} className="adm-card">
                  <div className="adm-row">
                    <Link href={`/admin/bookings/${b.id}`} className="adm-link">
                      {b.name}
                    </Link>
                    <StatusBadge status={b.status} />
                  </div>
                  <p>
                    {serviceName(b.service)} · <Assignee id={b.stylist} roster={roster} />
                  </p>
                  <p className="adm-muted">
                    {formatShortDate(b.appointment_date)}, {b.appointment_time} ·{" "}
                    {b.phone}
                  </p>
                  <PaymentForm
                    id={b.id}
                    current={null}
                    loyalty={loyaltyNote(visits.get(b.id))}
                    suggested={price.suggested}
                    hint={price.hint}
                    today={o.today}
                    canComplete={b.status === "confirmed"}
                    compact
                  />
                </li>
              );
            })}
          </ul>
        )}
        {o.awaitingCount > o.awaiting.length && (
          <p className="adm-muted">
            Showing the {o.awaiting.length} oldest of {o.awaitingCount}.
          </p>
        )}
      </section>

      <section>
        <h2 className="adm-heading">Collected in {monthLabel(month)}</h2>
        {o.payments.length === 0 ? (
          <p className="adm-empty">No payments were recorded this month.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Collected on</th>
                  <th>Customer</th>
                  <th>Treatment</th>
                  <th>Assigned to</th>
                  <th>How</th>
                  <th className="adm-num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {o.payments.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Collected on">
                      <Link href={`/admin/bookings/${p.id}#payment`} className="adm-link">
                        {p.paid_on ? formatShortDate(p.paid_on) : ""}
                      </Link>
                    </td>
                    <td data-label="Customer">
                      {p.name}
                      <span className="adm-sub">
                        Visit {formatShortDate(p.appointment_date)}
                      </span>
                    </td>
                    <td data-label="Treatment">{serviceName(p.service)}</td>
                    <td data-label="Assigned to">
                      <Assignee id={p.stylist} roster={roster} />
                    </td>
                    <td data-label="How">{method(p.payment_method)}</td>
                    <td data-label="Amount" className="adm-num">
                      {p.payment_method === "waived"
                        ? "No charge"
                        : formatAed(p.payment_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={5}>
                    Total, {takings.length} {takings.length === 1 ? "payment" : "payments"}
                  </th>
                  <th className="adm-num">{formatAed(o.collectedMonth)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
