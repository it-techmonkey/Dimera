import Link from "next/link";
import type { Roster } from "@/lib/roster";
import {
  serviceName,
  statusLabels,
  type Booking,
  type Status,
} from "@/lib/bookings";
import { formatAed, isAwaitingPayment } from "@/lib/payments";
import { formatShortDate } from "@/lib/time";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`adm-badge adm-badge-${status}`}>
      {statusLabels[status] ?? status}
    </span>
  );
}

/** Who a booking is with. Unassigned is flagged so it can't be missed. */
export function Assignee({ id, roster }: { id: string; roster: Roster }) {
  return roster.isAssigned(id) ? (
    <span className="adm-who">{roster.name(id)}</span>
  ) : (
    <span className="adm-who adm-who-none">{roster.name(id)}</span>
  );
}

/** Whether the money has been collected, for visits that took place. */
export function PaymentBadge({ b }: { b: Booking }) {
  if (b.payment_amount !== null)
    return b.payment_method === "waived" ? (
      <span className="adm-badge adm-badge-cancelled">No charge</span>
    ) : (
      <span className="adm-badge adm-badge-confirmed">
        Paid {formatAed(b.payment_amount)}
      </span>
    );
  if (isAwaitingPayment(b))
    return <span className="adm-badge adm-badge-pending">Awaiting payment</span>;
  return <span className="adm-muted">–</span>;
}

export function BookingsTable({
  rows,
  roster,
}: {
  rows: Booking[];
  roster: Roster;
}) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead>
          <tr>
            <th>Appointment</th>
            <th>Customer</th>
            <th>Service</th>
            <th>Assigned to</th>
            <th>Status</th>
            <th>Payment</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td data-label="Appointment">
                <Link href={`/admin/bookings/${b.id}`} className="adm-link">
                  {formatShortDate(b.appointment_date)}, {b.appointment_time}
                </Link>
              </td>
              <td data-label="Customer">
                {b.name}
                <span className="adm-sub">{b.phone}</span>
              </td>
              <td data-label="Service">{serviceName(b.service)}</td>
              <td data-label="Assigned to">
                <Assignee id={b.stylist} roster={roster} />
              </td>
              <td data-label="Status">
                <StatusBadge status={b.status} />
              </td>
              <td data-label="Payment">
                <PaymentBadge b={b} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type PagerProps = {
  page: number;
  pages: number;
  path: string;
  /** Other search params to keep while paging. */
  params: Record<string, string>;
};

export function Pager({ page, pages, path, params }: PagerProps) {
  if (pages <= 1) return null;
  const href = (n: number) =>
    `${path}?${new URLSearchParams({ ...params, page: String(n) })}`;
  return (
    <nav aria-label="Pages" className="adm-pager">
      {page > 1 && (
        <Link href={href(page - 1)} className="adm-btn">
          Previous
        </Link>
      )}
      <span className="adm-muted">
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Link href={href(page + 1)} className="adm-btn">
          Next
        </Link>
      )}
    </nav>
  );
}
