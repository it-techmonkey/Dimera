import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import AttendanceSheet, { type SheetRow } from "@/components/admin/AttendanceSheet";
import { BookingsTable } from "@/components/admin/ui";
import {
  dateParam,
  firstParam,
  type SearchParams,
} from "@/lib/admin/bookings";
import {
  getAbsenceConflicts,
  getAttendanceDay,
  getAttendanceMonth,
} from "@/lib/admin/attendance";
import {
  attendanceLabels,
  attendanceShort,
  attendanceStatuses,
  formatHours,
  isAttendanceStatus,
  minutesWorked,
  type AttendanceStatus,
} from "@/lib/attendance";
import { getRoster } from "@/lib/staff";
import {
  addDays,
  formatDate,
  monthLabel,
  monthRange,
  parseMonth,
  salonMonth,
  salonToday,
  shiftMonth,
} from "@/lib/time";

export const metadata: Metadata = { title: "Attendance" };

const dow = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const view = firstParam(params.view) === "month" ? "month" : "day";
  const today = salonToday();

  const tabs = (
    <div className="adm-actions" role="group" aria-label="View">
      <Link
        href={`/admin/attendance?date=${today}`}
        aria-current={view === "day" ? "page" : undefined}
        className={`adm-btn ${view === "day" ? "adm-btn-primary" : ""}`}
      >
        Day
      </Link>
      <Link
        href="/admin/attendance?view=month"
        aria-current={view === "month" ? "page" : undefined}
        className={`adm-btn ${view === "month" ? "adm-btn-primary" : ""}`}
      >
        Month
      </Link>
    </div>
  );

  // ---------------------------- Month ----------------------------
  if (view === "month") {
    const month = parseMonth(firstParam(params.month));
    const { staff, records } = await getAttendanceMonth(month);
    const only = firstParam(params.staff);
    const shown = only ? staff.filter((s) => s.id === only) : staff;
    const { first, last } = monthRange(month);
    const days: string[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
    const at = new Map(records.map((r) => [`${r.staff_id}|${r.day}`, r]));
    const link = (m: string) =>
      `/admin/attendance?view=month&month=${m}${only ? `&staff=${only}` : ""}`;

    return (
      <>
        <div className="adm-row">
          <h1 className="adm-title">Attendance</h1>
          <a href={`/admin/attendance-export?month=${month}`} className="adm-btn" download>
            Export {monthLabel(month)} (CSV)
          </a>
        </div>
        <div className="adm-card adm-cal-toolbar">
          {tabs}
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
        </div>
        {only && (
          <p className="adm-muted">
            Showing {shown[0]?.name ?? "one person"} only.{" "}
            <Link href={`/admin/attendance?view=month&month=${month}`} className="adm-link">
              Show everyone
            </Link>
          </p>
        )}

        <ul className="adm-legend" aria-label="Key">
          {attendanceStatuses.map((s) => (
            <li key={s}>
              <span className={`adm-att adm-att-${s}`}>{attendanceShort[s]}</span>
              {attendanceLabels[s]}
            </li>
          ))}
        </ul>

        {shown.length === 0 ? (
          <p className="adm-empty">No staff to show.</p>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-att-grid">
              <caption className="sr-only">Attendance for {monthLabel(month)}</caption>
              <thead>
                <tr>
                  <th scope="col">Employee</th>
                  {days.map((d) => (
                    <th key={d} scope="col" className={d === today ? "is-today" : ""}>
                      <Link href={`/admin/attendance?date=${d}`}>
                        {Number(d.slice(8))}
                        <span>{"SMTWTFS"[dow(d)]}</span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">
                      <Link href={`/admin/staff/${s.id}`}>{s.name}</Link>
                    </th>
                    {days.map((d) => {
                      const r = at.get(`${s.id}|${d}`);
                      const off = !r && s.day_off === dow(d);
                      return (
                        <td key={d}>
                          {r && isAttendanceStatus(r.status) ? (
                            <span
                              className={`adm-att adm-att-${r.status}`}
                              title={`${s.name}, ${d}: ${attendanceLabels[r.status]}${r.note ? ` (${r.note})` : ""}`}
                            >
                              {attendanceShort[r.status]}
                            </span>
                          ) : off ? (
                            <span className="adm-att adm-att-weekly" title={`${s.name}: weekly day off`}>
                              off
                            </span>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h2 className="adm-heading">Summary for {monthLabel(month)}</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th className="adm-num">Present</th>
                <th className="adm-num">Late</th>
                <th className="adm-num">Half day</th>
                <th className="adm-num">Absent</th>
                <th className="adm-num">On leave</th>
                <th className="adm-num">Day off</th>
                <th className="adm-num">Hours</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => {
                const mine = records.filter((r) => r.staff_id === s.id);
                const count = (st: AttendanceStatus) => mine.filter((r) => r.status === st).length;
                const minutes = mine.reduce((sum, r) => sum + (minutesWorked(r.check_in, r.check_out) ?? 0), 0);
                return (
                  <tr key={s.id}>
                    <td data-label="Employee">{s.name}</td>
                    <td data-label="Present" className="adm-num">{count("present")}</td>
                    <td data-label="Late" className="adm-num">{count("late")}</td>
                    <td data-label="Half day" className="adm-num">{count("half_day")}</td>
                    <td data-label="Absent" className="adm-num">{count("absent")}</td>
                    <td data-label="On leave" className="adm-num">{count("leave")}</td>
                    <td data-label="Day off" className="adm-num">{count("day_off")}</td>
                    <td data-label="Hours" className="adm-num">{minutes ? formatHours(minutes) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="adm-muted">
          Hours are added up from check-in and check-out times where both were
          entered. Days not marked are left out.
        </p>
      </>
    );
  }

  // ----------------------------- Day -----------------------------
  const date = dateParam(params.date) || today;
  const [rows, conflicts, roster] = await Promise.all([
    getAttendanceDay(date),
    getAbsenceConflicts(date),
    getRoster(),
  ]);
  const sheet: SheetRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    title: r.title,
    inactive: !r.active,
    status: r.status ?? "",
    weeklyOff: r.day_off === dow(date),
    checkIn: r.check_in ?? "",
    checkOut: r.check_out ?? "",
    note: r.note ?? "",
  }));
  const saved = (st: AttendanceStatus) => rows.filter((r) => r.status === st).length;
  const marked = rows.filter((r) => r.status).length;
  const link = (d: string) => `/admin/attendance?date=${d}`;

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">Attendance</h1>
        <Link href="/admin/staff#add" className="adm-btn">
          Add an employee
        </Link>
      </div>
      <div className="adm-card adm-cal-toolbar">
        {tabs}
        <div className="adm-actions">
          <Link href={link(addDays(date, -1))} className="adm-btn">
            Previous day
          </Link>
          <Link href={link(today)} className="adm-btn">
            Today
          </Link>
          <Link href={link(addDays(date, 1))} className="adm-btn">
            Next day
          </Link>
          <Form key={date} action="/admin/attendance" className="adm-actions">
            <input type="date" name="date" aria-label="Go to date" defaultValue={date} className="adm-input" />
            <button type="submit" className="adm-btn">
              Go
            </button>
          </Form>
        </div>
      </div>

      <h2 className="adm-heading">{formatDate(date)} {date.slice(0, 4)}</h2>
      <p className="adm-muted">
        {marked === 0
          ? "Nothing marked yet for this day."
          : `${marked} of ${rows.length} marked: ${attendanceStatuses
              .filter((s) => saved(s) > 0)
              .map((s) => `${saved(s)} ${attendanceLabels[s].toLowerCase()}`)
              .join(", ")}.`}
      </p>

      {conflicts.length > 0 && (
        <div role="status" className="adm-alert adm-alert-warn">
          <p>
            {conflicts.length} {conflicts.length === 1 ? "booking is" : "bookings are"} given to
            someone who is away this day. Reassign{" "}
            {conflicts.length === 1 ? "it" : "them"} or change their attendance.
          </p>
          <BookingsTable rows={conflicts} roster={roster} />
        </div>
      )}

      {sheet.length === 0 ? (
        <p className="adm-empty">
          No employees yet. <Link href="/admin/staff#add" className="adm-link">Add one</Link>.
        </p>
      ) : (
        <AttendanceSheet key={date} date={date} future={date > today} rows={sheet} />
      )}
    </>
  );
}
