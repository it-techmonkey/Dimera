import Link from "next/link";
import AutoRefresh from "@/components/admin/AutoRefresh";
import AssignControl from "@/components/admin/AssignControl";
import StatusActions from "@/components/admin/StatusActions";
import { Assignee, StatusBadge } from "@/components/admin/ui";
import { getOverview } from "@/lib/admin/bookings";
import { getAbsenceConflicts } from "@/lib/admin/attendance";
import { getRoster } from "@/lib/staff";
import {
  nextStatuses,
  serviceName,
} from "@/lib/bookings";
import {
  addDays,
  formatDate,
  formatShortDate,
  formatTimestamp,
} from "@/lib/time";

export default async function OverviewPage() {
  const { today, stats, pending, schedule } = await getOverview();
  const roster = await getRoster();
  const away = await getAbsenceConflicts(today);

  const cards = [
    {
      label: "New requests",
      value: stats.pending,
      href: "/admin/bookings?status=pending",
    },
    {
      label: "Today",
      value: stats.today,
      href: `/admin/calendar?date=${today}`,
    },
    {
      label: "Confirmed, next 7 days",
      value: stats.upcoming,
      href: `/admin/bookings?status=confirmed&from=${addDays(today, 1)}&to=${addDays(today, 7)}`,
    },
    {
      label: "Past visits to close",
      value: stats.overdue,
      href: `/admin/bookings?status=confirmed&to=${addDays(today, -1)}`,
    },
  ];

  return (
    <>
      <AutoRefresh />
      <h1 className="adm-title">{formatDate(today)}</h1>

      {away.length > 0 && (
        <div role="status" className="adm-alert adm-alert-warn">
          <p>
            {away.length} {away.length === 1 ? "booking today is" : "bookings today are"} given
            to someone who is away: {[...new Set(away.map((b) => roster.name(b.stylist)))].join(", ")}.{" "}
            <Link href={`/admin/attendance?date=${today}`} className="adm-link">
              See attendance
            </Link>
          </p>
        </div>
      )}

      <ul className="adm-stats">
        {cards.map((card) => (
          <li key={card.label}>
            <Link href={card.href} className="adm-card adm-stat">
              <strong>{card.value}</strong>
              <span>{card.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="adm-columns">
        <section>
          <h2 className="adm-heading">New requests</h2>
          {pending.length === 0 && (
            <p className="adm-empty">No requests are waiting.</p>
          )}
          <ul className="adm-list">
            {pending.map((b) => (
              <li key={b.id} className="adm-card">
                <Link href={`/admin/bookings/${b.id}`} className="adm-link">
                  {b.name}
                </Link>
                <p>{serviceName(b.service)}</p>
                <p>
                  {formatShortDate(b.appointment_date)}, {b.appointment_time}
                  {b.appointment_date < today && (
                    <span className="adm-danger"> (date has passed)</span>
                  )}
                </p>
                <p className="adm-muted">
                  {b.phone} · requested {formatTimestamp(b.created_at)}
                </p>
                <AssignControl
                  id={b.id}
                  current={b.stylist}
                  currentLabel={roster.name(b.stylist)}
                  canUnassign
                  team={roster.choices(false)}
                />
                <StatusActions
                  id={b.id}
                  status={b.status}
                  options={["confirmed", "declined"]}
                  canConfirm={roster.isAssigned(b.stylist)}
                />
              </li>
            ))}
          </ul>
          {stats.pending > pending.length && (
            <Link href="/admin/bookings?status=pending" className="adm-btn">
              See all {stats.pending}
            </Link>
          )}
        </section>

        <section>
          <h2 className="adm-heading">Today&rsquo;s appointments</h2>
          {schedule.length === 0 && (
            <p className="adm-empty">Nothing is confirmed for today.</p>
          )}
          <ul className="adm-list">
            {schedule.map((b) => (
              <li key={b.id} className="adm-card">
                <div className="adm-row">
                  <Link href={`/admin/bookings/${b.id}`} className="adm-link">
                    {b.appointment_time} · {b.name}
                  </Link>
                  <StatusBadge status={b.status} />
                </div>
                <p>
                  {serviceName(b.service)} · <Assignee id={b.stylist} roster={roster} />
                </p>
                {b.status === "confirmed" && (
                  <StatusActions
                    id={b.id}
                    status={b.status}
                    options={nextStatuses(
                      b.status,
                      b.appointment_date,
                      today,
                    ).filter((s) => s === "completed" || s === "no_show")}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
