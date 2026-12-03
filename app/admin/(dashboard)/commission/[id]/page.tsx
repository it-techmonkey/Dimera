import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PayoutForm, PrintButton, RemovePayoutButton } from "@/components/admin/PayoutForm";
import { firstParam, type SearchParams } from "@/lib/admin/bookings";
import { getStatement } from "@/lib/admin/commission";
import { serviceName } from "@/lib/bookings";
import { formatBalance, formatRate } from "@/lib/commission";
import { formatAed } from "@/lib/payments";
import {
  formatShortDate,
  monthLabel,
  parseMonth,
  salonMonth,
  salonToday,
  shiftMonth,
} from "@/lib/time";

export const metadata: Metadata = { title: "Commission statement" };

export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const month = parseMonth(firstParam((await searchParams).month));
  const s = await getStatement(id, month);
  if (!s) notFound();
  const link = (m: string) => `/admin/commission/${id}?month=${m}`;
  const owed = Number(s.balance);

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">
          {s.person.name}
          <span className="adm-sub">Commission statement, {monthLabel(month)}</span>
        </h1>
        <div className="adm-actions adm-noprint">
          <PrintButton />
          <a href={`/admin/commission-export?month=${month}&staff=${id}`} className="adm-btn" download>
            Export (CSV)
          </a>
        </div>
      </div>

      <div className="adm-card adm-cal-toolbar adm-noprint">
        <div className="adm-actions" role="group" aria-label="Month">
          <Link href={link(shiftMonth(month, -1))} className="adm-btn">
            Previous month
          </Link>
          <strong className="adm-month">{monthLabel(month)}</strong>
          <Link href={link(shiftMonth(month, 1))} className="adm-btn">
            Next month
          </Link>
          {month !== salonMonth() && (
            <Link href={link(salonMonth())} className="adm-btn">
              This month
            </Link>
          )}
        </div>
        <Link href={`/admin/commission?month=${month}`} className="adm-btn">
          All employees
        </Link>
      </div>

      <ul className="adm-stats">
        <li className="adm-card adm-stat">
          <strong>{formatAed(s.collected)}</strong>
          <span>Collected on {s.lines.length} {s.lines.length === 1 ? "visit" : "visits"}</span>
        </li>
        <li className="adm-card adm-stat">
          <strong>{formatAed(s.due)}</strong>
          <span>Commission earned</span>
        </li>
        <li className="adm-card adm-stat">
          <strong>{formatAed(s.paidOut)}</strong>
          <span>Paid out</span>
        </li>
        <li className={`adm-card adm-stat ${owed > 0 ? "adm-stat-warn" : ""}`}>
          <strong>{formatBalance(s.balance)}</strong>
          <span>Still to pay</span>
        </li>
      </ul>

      <h2 className="adm-heading">Visits</h2>
      {s.lines.length === 0 ? (
        <p className="adm-empty">
          No commissionable payments were collected this month.
          {Number(s.person.rate) === 0 && (
            <>
              {" "}
              {s.person.name} has no commission rate set.{" "}
              <Link href={`/admin/staff/${id}`} className="adm-link">
                Set a rate
              </Link>
            </>
          )}
        </p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Collected on</th>
                <th>Customer</th>
                <th>Treatment</th>
                <th className="adm-num">Collected</th>
                <th className="adm-num">Rate</th>
                <th className="adm-num">Commission</th>
              </tr>
            </thead>
            <tbody>
              {s.lines.map((l) => (
                <tr key={l.id}>
                  <td data-label="Collected on">
                    <Link href={`/admin/bookings/${l.id}#payment`} className="adm-link">
                      {l.paid_on ? formatShortDate(l.paid_on) : ""}
                    </Link>
                  </td>
                  <td data-label="Customer">{l.name}</td>
                  <td data-label="Treatment">{serviceName(l.service)}</td>
                  <td data-label="Collected" className="adm-num">{formatAed(l.payment_amount)}</td>
                  <td data-label="Rate" className="adm-num">{formatRate(l.rate)}</td>
                  <td data-label="Commission" className="adm-num">{formatAed(l.commission)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={3}>Total</th>
                <th className="adm-num">{formatAed(s.collected)}</th>
                <th />
                <th className="adm-num">{formatAed(s.due)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <h2 className="adm-heading">Payouts</h2>
      {s.payouts.length === 0 ? (
        <p className="adm-muted">Nothing has been paid out for {monthLabel(month)} yet.</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Paid on</th>
                <th>Note</th>
                <th className="adm-num">Amount</th>
                <th className="adm-noprint" />
              </tr>
            </thead>
            <tbody>
              {s.payouts.map((p) => (
                <tr key={p.id}>
                  <td data-label="Paid on">{formatShortDate(p.paid_on)}</td>
                  <td data-label="Note">{p.note || "–"}</td>
                  <td data-label="Amount" className="adm-num">{formatAed(p.amount)}</td>
                  <td className="adm-noprint">
                    <RemovePayoutButton id={p.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="adm-card adm-noprint">
        <h2 className="adm-heading">Record a payout</h2>
        <p className="adm-muted">
          Note what you have paid {s.person.name} for {monthLabel(month)}. A part
          payment is fine: the amount still to pay updates.
        </p>
        <PayoutForm
          staffId={id}
          month={month}
          suggested={owed > 0 ? s.balance : ""}
          today={salonToday()}
        />
      </section>
    </>
  );
}
