import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import AutoRefresh from "@/components/admin/AutoRefresh";
import TimeGrid, {
  type GridColumn,
  type GridEvent,
} from "@/components/admin/TimeGrid";
import {
  dateParam,
  firstParam,
  getDiary,
  type SearchParams,
} from "@/lib/admin/bookings";
import { toMinutes } from "@/lib/availability";
import {
  serviceName,
  statusLabels,
  type Booking,
  type Status,
} from "@/lib/bookings";
import { salonCloses } from "@/lib/data";
import { getRoster } from "@/lib/staff";
import {
  addDays,
  formatDate,
  formatShortDate,
  salonNow,
  salonToday,
  weekStart,
} from "@/lib/time";

export const metadata: Metadata = { title: "Calendar" };

const statusOrder: Status[] = ["pending", "confirmed", "completed", "no_show"];

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const today = salonToday();
  const date = dateParam(params.date) || today;
  const view = firstParam(params.view) === "day" ? "day" : "week";
  const roster = await getRoster();
  const requested = firstParam(params.stylist);
  const stylist =
    requested === "any" || roster.find(requested) ? requested : "";

  const monday = weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const week = await getDiary(days[0], days[6]);
  const bookings = stylist ? week.filter((b) => b.stylist === stylist) : week;
  const shown = view === "week" ? bookings : bookings.filter((b) => b.appointment_date === date);

  // ---- Which bookings overlap another booking for the same team member ----
  const clashing = new Set<string>();
  for (const a of shown) {
    if (!roster.artisanIds.includes(a.stylist)) continue;
    const aStart = toMinutes(a.appointment_time);
    for (const b of shown) {
      if (a.id >= b.id) continue;
      if (a.stylist !== b.stylist || a.appointment_date !== b.appointment_date) continue;
      const bStart = toMinutes(b.appointment_time);
      if (aStart < bStart + b.duration_min && bStart < aStart + a.duration_min) {
        clashing.add(a.id);
        clashing.add(b.id);
      }
    }
  }

  // ---- Visible hours: opening time to closing time, wider if bookings need it ----
  const open = 10 * 60;
  const close = toMinutes(salonCloses);
  const starts = shown.map((b) => toMinutes(b.appointment_time));
  const ends = shown.map((b) => toMinutes(b.appointment_time) + b.duration_min);
  const from = Math.floor(Math.min(open, ...starts) / 60) * 60;
  const to = Math.min(24 * 60, Math.ceil(Math.max(close, ...ends) / 60) * 60);

  const toEvent = (b: Booking): GridEvent => {
    const start = toMinutes(b.appointment_time);
    const who = roster.name(b.stylist);
    return {
      id: b.id,
      start,
      end: start + b.duration_min,
      href: `/admin/bookings/${b.id}`,
      title: `${b.appointment_time} ${b.name}, ${serviceName(b.service)}, assigned to ${who}, ${statusLabels[b.status]}${clashing.has(b.id) ? ", overlaps another booking" : ""}`,
      lines: [b.name, serviceName(b.service)],
      who,
      initial: roster.isAssigned(b.stylist) ? who.charAt(0) : "?",
      assigned: roster.isAssigned(b.stylist),
      className: `adm-ev-${b.status}${clashing.has(b.id) ? " adm-ev-clash" : ""}`,
    };
  };

  const link = (change: { date?: string; view?: string; stylist?: string }) => {
    const query = new URLSearchParams({
      view: change.view ?? view,
      date: change.date ?? date,
    });
    const s = change.stylist ?? stylist;
    if (s) query.set("stylist", s);
    return `/admin/calendar?${query}`;
  };

  const addHref = (day: string, who: string) => (time: string) =>
    `/admin/bookings/new?${new URLSearchParams({ date: day, time, ...(who && who !== "any" && { stylist: who }) })}`;

  // ---- Columns: seven days, or one column per team member ----
  let columns: GridColumn[];
  if (view === "week") {
    columns = days.map((day) => {
      const mine = bookings.filter((b) => b.appointment_date === day);
      const [weekday, number, month] = formatShortDate(day).split(" ");
      return {
        key: day,
        isToday: day === today,
        events: mine.map((b) => toEvent(b)),
        addHref: addHref(day, stylist),
        header: (
          <Link
            href={link({ date: day, view: "day" })}
            aria-current={day === date ? "date" : undefined}
          >
            <span>{weekday}</span>
            <strong>
              {number} {month}
            </strong>
            <span>
              {mine.length} {mine.length === 1 ? "booking" : "bookings"}
            </span>
          </Link>
        ),
      };
    });
  } else {
    const ids = [
      "any",
      ...roster.team.map((s) => s.id),
      // Anyone else with bookings that day, e.g. someone since made inactive.
      ...new Set(
        shown
          .map((b) => b.stylist)
          .filter((id) => id !== "any" && !roster.isAssigned(id)),
      ),
    ].filter((id) => !stylist || id === stylist);
    columns = ids.map((id) => {
      const mine = shown.filter((b) => b.stylist === id);
      return {
        key: id,
        isToday: date === today,
        events: mine.map((b) => toEvent(b)),
        addHref: addHref(date, id),
        header: (
          <div>
            <strong>{roster.name(id)}</strong>
            <span>
              {mine.length} {mine.length === 1 ? "booking" : "bookings"}
            </span>
          </div>
        ),
      };
    });
  }

  const nowMinutes = toMinutes(salonNow());
  const showNow = view === "week" ? days.includes(today) : date === today;
  const step = view === "week" ? 7 : 1;
  const range = (() => {
    const first = formatShortDate(days[0]).split(" ");
    const last = formatShortDate(days[6]).split(" ");
    return `${first[1]} ${first[2]} – ${last[1]} ${last[2]} ${last[3]}`;
  })();
  const counts = statusOrder.map((s) => ({
    status: s,
    count: shown.filter((b) => b.status === s).length,
  }));

  return (
    <>
      <AutoRefresh />
      <div className="adm-row">
        <h1 className="adm-title">{view === "week" ? range : formatDate(date)}</h1>
        <div className="adm-actions">
          <Link href={link({ date: addDays(date, -step) })} className="adm-btn">
            {view === "week" ? "Previous week" : "Previous day"}
          </Link>
          <Link href={link({ date: today })} className="adm-btn">
            Today
          </Link>
          <Link href={link({ date: addDays(date, step) })} className="adm-btn">
            {view === "week" ? "Next week" : "Next day"}
          </Link>
        </div>
      </div>

      <div className="adm-card adm-cal-toolbar">
        <div className="adm-actions" role="group" aria-label="View">
          <Link
            href={link({ view: "week" })}
            aria-current={view === "week" ? "page" : undefined}
            className={`adm-btn ${view === "week" ? "adm-btn-primary" : ""}`}
          >
            Week
          </Link>
          <Link
            href={link({ view: "day" })}
            aria-current={view === "day" ? "page" : undefined}
            className={`adm-btn ${view === "day" ? "adm-btn-primary" : ""}`}
          >
            Day
          </Link>
        </div>
        <Form key={`${date}${stylist}${view}`} action="/admin/calendar" className="adm-actions">
          <input type="hidden" name="view" value={view} />
          <input
            type="date"
            name="date"
            aria-label="Go to date"
            defaultValue={date}
            className="adm-input"
          />
          <select name="stylist" aria-label="Team member" defaultValue={stylist} className="adm-input">
            <option value="">Whole team</option>
            {roster.choices(true).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <button type="submit" className="adm-btn">
            Show
          </button>
        </Form>
      </div>

      <ul className="adm-legend" aria-label="Colour key">
        {counts.map(({ status, count }) => (
          <li key={status}>
            <span className={`adm-swatch adm-ev-${status}`} aria-hidden="true" />
            {statusLabels[status]} ({count})
          </li>
        ))}
      </ul>

      {clashing.size > 0 && (
        <div role="status" className="adm-alert adm-alert-warn">
          {clashing.size} bookings overlap another booking for the same team member
          (outlined in red). Open one to move it.
        </div>
      )}

      <TimeGrid
        columns={columns}
        from={from}
        to={to}
        now={showNow ? nowMinutes : null}
        minColumn={view === "week" ? 150 : 170}
      />
      <p className="adm-muted">
        Blocks are as long as the treatment. Click an empty space to add a
        booking at that time. Lengths are set in the booking form.
      </p>
    </>
  );
}
