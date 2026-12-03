import type { Metadata } from "next";
import Link from "next/link";
import { firstParam, type SearchParams } from "@/lib/admin/bookings";
import { getCommissionOverview } from "@/lib/admin/commission";
import { formatBalance, formatRate } from "@/lib/commission";
import { formatAed } from "@/lib/payments";
import { monthLabel, parseMonth, salonMonth, shiftMonth } from "@/lib/time";

export const metadata: Metadata = { title: "Commission" };

export default async function CommissionPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const month = parseMonth(firstParam((await searchParams).month));
  const o = await getCommissionOverview(month);
  const link = (m: string) => `/admin/commission?month=${m}`;
  const noRate = o.rows.filter((r) => r.active && Number(r.rate) === 0);

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Commission</h1>
        <a href={`/admin/commission-export?month=${month}`} className="adm-btn" download>
          Export {monthLabel(month)} (CSV)
        </a>
      </div>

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
        {month !== salonMonth() && (
          <Link href={link(salonMonth())} className="adm-btn">
            This month
          </Link>
        )}
      </div>

      <ul className="adm-stats">
        <li className="adm-card adm-stat">
          <strong>{formatAed(o.totals.collected)}</strong>
          <span>Collected, with commission</span>
        </li>
        <li className="adm-card adm-stat">
          <strong>{formatAed(o.totals.due)}</strong>
          <span>Commission earned</span>
        </li>
        <li className="adm-card adm-stat">
          <strong>{formatAed(o.totals.paidOut)}</strong>
          <span>Paid out</span>
        </li>
        <li className={`adm-card adm-stat ${Number(o.totals.balance) > 0 ? "adm-stat-warn" : ""}`}>
          <strong>{formatBalance(o.totals.balance)}</strong>
          <span>Still to pay</span>
        </li>
      </ul>

      {noRate.length > 0 && (
        <div role="status" className="adm-alert adm-alert-warn">
          <p>
            No commission rate is set for {noRate.map((r) => r.name).join(", ")}, so
            they earn nothing yet.{" "}
            <Link href={`/admin/staff/${noRate[0].id}`} className="adm-link">
              Set a rate
            </Link>
          </p>
        </div>
      )}

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th className="adm-num">Visits</th>
              <th className="adm-num">Collected</th>
              <th className="adm-num">Default rate</th>
              <th className="adm-num">Commission</th>
              <th className="adm-num">Paid out</th>
              <th className="adm-num">Still to pay</th>
            </tr>
          </thead>
          <tbody>
            {o.rows.map((r) => (
              <tr key={r.id}>
                <td data-label="Employee">
                  <Link href={`/admin/commission/${r.id}?month=${month}`} className="adm-link">
                    {r.name}
                  </Link>
                  {!r.active && <span className="adm-sub">No longer working here</span>}
                </td>
                <td data-label="Visits" className="adm-num">{r.visits}</td>
                <td data-label="Collected" className="adm-num">{formatAed(r.collected)}</td>
                <td data-label="Default rate" className="adm-num">{formatRate(r.rate)}</td>
                <td data-label="Commission" className="adm-num">{formatAed(r.due)}</td>
                <td data-label="Paid out" className="adm-num">{formatAed(r.paidOut)}</td>
                <td data-label="Still to pay" className="adm-num">
                  <strong>{formatBalance(r.balance)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Total</th>
              <th />
              <th className="adm-num">{formatAed(o.totals.collected)}</th>
              <th />
              <th className="adm-num">{formatAed(o.totals.due)}</th>
              <th className="adm-num">{formatAed(o.totals.paidOut)}</th>
              <th className="adm-num">{formatBalance(o.totals.balance)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      {Number(o.unassignedCollected) > 0 && (
        <p className="adm-muted">
          {formatAed(o.unassignedCollected)} was collected on {o.unassignedVisits}{" "}
          {o.unassignedVisits === 1 ? "visit" : "visits"} that nobody was assigned to,
          so it earns no commission. Assign the booking to give it to someone.
        </p>
      )}
      <p className="adm-muted">
        Commission is the money collected for a person&rsquo;s visits times their rate
        for that kind of treatment, counted in the month it was collected. The rate
        is fixed when the payment is recorded, so changing a rate later does not
        change past months. Open a name for the full statement.
      </p>
    </>
  );
}
