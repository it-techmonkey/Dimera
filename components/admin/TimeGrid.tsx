import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { fromMinutes } from "@/lib/availability";
import { layoutLanes, MIN_BLOCK } from "@/lib/calendar";

export type GridEvent = {
  id: string;
  start: number;
  end: number;
  href: string;
  /** Full description, shown on hover and read by screen readers. */
  title: string;
  /** What to print inside the block: name, treatment. */
  lines: string[];
  /** Who the booking is assigned to, always shown. */
  who: string;
  /** One character for blocks too narrow to fit the name. */
  initial: string;
  assigned: boolean;
  className: string;
};

export type GridColumn = {
  key: string;
  header: ReactNode;
  isToday?: boolean;
  events: GridEvent[];
  /** Where an empty 30-minute cell leads: a new booking at that time. */
  addHref: (time: string) => string;
};

type Props = {
  columns: GridColumn[];
  /** Visible range, in minutes since midnight. */
  from: number;
  to: number;
  /** The current time, drawn as a line in today's column. */
  now: number | null;
  /** Narrowest a column may get before the grid scrolls sideways. */
  minColumn: number;
};

/** One pixel per minute, so a block's height is its length in minutes. */
export default function TimeGrid({ columns, from, to, now, minColumn }: Props) {
  const hours: number[] = [];
  for (let m = from; m < to; m += 60) hours.push(m);
  const halves: number[] = [];
  for (let m = from; m < to; m += 30) halves.push(m);

  const style = {
    "--cols": columns.length,
    "--col-min": `${minColumn}px`,
  } as CSSProperties;

  return (
    <div className="adm-cal" style={style}>
      <div className="adm-cal-head">
        <div className="adm-cal-corner" />
        {columns.map((c) => (
          <div
            key={c.key}
            className={`adm-cal-colhead ${c.isToday ? "is-today" : ""}`}
          >
            {c.header}
          </div>
        ))}
      </div>

      <div className="adm-cal-body" style={{ height: to - from }}>
        <div className="adm-cal-gutter" aria-hidden="true">
          {hours.map((m) => (
            <span key={m} style={{ top: m - from }}>
              {fromMinutes(m)}
            </span>
          ))}
        </div>

        {columns.map((c) => (
          <div key={c.key} className="adm-cal-col">
            {/* A mouse shortcut for adding a booking. Keyboard users have the
                New booking button, so these stay out of the tab order. */}
            {halves.map((m) => (
              <Link
                key={m}
                href={c.addHref(fromMinutes(m))}
                tabIndex={-1}
                aria-hidden="true"
                className="adm-cal-cell"
                style={{ top: m - from }}
              />
            ))}

            {layoutLanes(c.events).map(({ item, lane, lanes }) => {
              const top = Math.max(item.start, from) - from;
              const height = Math.max(Math.min(item.end, to) - Math.max(item.start, from), MIN_BLOCK);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  title={item.title}
                  aria-label={item.title}
                  className={`adm-ev ${item.className} ${height < 46 ? "adm-ev-short" : ""}`}
                  style={{
                    top,
                    height,
                    left: `calc(${(lane / lanes) * 100}% + 1px)`,
                    width: `calc(${100 / lanes}% - 2px)`,
                  }}
                >
                  <span className="adm-ev-time">
                    {fromMinutes(item.start)}–{fromMinutes(item.end)}
                  </span>
                  {item.lines.map((line, i) => (
                    <span key={i} className={i === 0 ? "adm-ev-name" : undefined}>
                      {line}
                    </span>
                  ))}
                  <span className={`adm-ev-who ${item.assigned ? "" : "adm-ev-who-none"}`}>
                    <span className="adm-who-full">{item.who}</span>
                    <span className="adm-who-initial" aria-hidden="true">
                      {item.initial}
                    </span>
                  </span>
                </Link>
              );
            })}

            {c.isToday && now !== null && now >= from && now <= to && (
              <div className="adm-cal-now" style={{ top: now - from }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
