"use client";

import { useState, useTransition } from "react";
import { saveAttendanceAction } from "@/app/admin/attendance-actions";
import type { ActionResult } from "@/lib/admin/action-utils";
import {
  attendanceLabels,
  attendanceStatuses,
  isWorking,
} from "@/lib/attendance";

export type SheetRow = {
  id: string;
  name: string;
  title: string | null;
  inactive: boolean;
  /** What is saved for this day; "" when nothing is. */
  status: string;
  /** Their weekly day off falls on this day (used when nothing is saved). */
  weeklyOff: boolean;
  checkIn: string;
  checkOut: string;
  note: string;
};

type Cell = { status: string; checkIn: string; checkOut: string; note: string };

/** The current time at the salon, as HH:MM, wherever this browser is. */
const salonNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

export default function AttendanceSheet({
  date,
  future,
  rows,
}: {
  date: string;
  /** The day hasn't happened yet: only leave, absent and day off make sense. */
  future: boolean;
  rows: SheetRow[];
}) {
  const initial = (r: SheetRow): Cell => ({
    status: r.status || (r.weeklyOff ? "day_off" : ""),
    checkIn: r.checkIn,
    checkOut: r.checkOut,
    note: r.note,
  });
  const [cells, setCells] = useState<Record<string, Cell>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, initial(r)])),
  );
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});

  const change = (id: string, patch: Partial<Cell>) => {
    setResult({});
    setCells((c) => ({ ...c, [id]: { ...c[id], ...patch } }));
  };

  const markEveryonePresent = () => {
    setResult({});
    setCells((c) =>
      Object.fromEntries(
        rows.map((r) => [
          r.id,
          // Leave anyone already marked, or on their day off, as they are.
          c[r.id].status ? c[r.id] : { ...c[r.id], status: "present" },
        ]),
      ),
    );
  };

  const save = () => {
    const data = new FormData();
    for (const r of rows) {
      const c = cells[r.id];
      data.set(`status_${r.id}`, c.status);
      data.set(`in_${r.id}`, c.checkIn);
      data.set(`out_${r.id}`, c.checkOut);
      data.set(`note_${r.id}`, c.note);
    }
    setResult({});
    startTransition(async () => {
      try {
        const next = await saveAttendanceAction(date, {}, data);
        startTransition(() => setResult(next));
      } catch {
        startTransition(() =>
          setResult({ error: "Could not reach the server. Refresh and try again." }),
        );
      }
    });
  };

  return (
    <form
      method="post"
      className="adm-sheet"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="adm-table-wrap">
        <table className="adm-table adm-att-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Status</th>
              <th>Check in</th>
              <th>Check out</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const c = cells[r.id];
              const working = isWorking(c.status);
              return (
                <tr key={r.id}>
                  <td data-label="Employee">
                    {r.name}
                    {r.inactive && <span className="adm-sub">No longer working here</span>}
                    {!r.inactive && r.title && <span className="adm-sub">{r.title}</span>}
                    {!r.status && r.weeklyOff && (
                      <span className="adm-sub">Weekly day off</span>
                    )}
                  </td>
                  <td data-label="Status">
                    <select
                      aria-label={`Status for ${r.name}`}
                      value={c.status}
                      onChange={(e) => {
                        const status = e.target.value;
                        change(r.id, isWorking(status) ? { status } : { status, checkIn: "", checkOut: "" });
                      }}
                      className={`adm-input adm-att-select ${c.status ? `is-${c.status}` : ""}`}
                    >
                      <option value="">Not marked</option>
                      {attendanceStatuses.map((s) => (
                        <option key={s} value={s} disabled={future && isWorking(s)}>
                          {attendanceLabels[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td data-label="Check in">
                    <div className="adm-time">
                      <input
                        type="time"
                        aria-label={`Check in for ${r.name}`}
                        value={c.checkIn}
                        disabled={!working}
                        onChange={(e) => change(r.id, { checkIn: e.target.value })}
                        className="adm-input"
                      />
                      <button
                        type="button"
                        className="adm-btn"
                        disabled={future}
                        onClick={() =>
                          change(r.id, {
                            checkIn: salonNow(),
                            status: isWorking(c.status) ? c.status : "present",
                          })
                        }
                      >
                        Now
                      </button>
                    </div>
                  </td>
                  <td data-label="Check out">
                    <div className="adm-time">
                      <input
                        type="time"
                        aria-label={`Check out for ${r.name}`}
                        value={c.checkOut}
                        disabled={!working}
                        onChange={(e) => change(r.id, { checkOut: e.target.value })}
                        className="adm-input"
                      />
                      <button
                        type="button"
                        className="adm-btn"
                        disabled={!working}
                        onClick={() => change(r.id, { checkOut: salonNow() })}
                      >
                        Now
                      </button>
                    </div>
                  </td>
                  <td data-label="Note">
                    <input
                      aria-label={`Note for ${r.name}`}
                      value={c.note}
                      maxLength={200}
                      onChange={(e) => change(r.id, { note: e.target.value })}
                      className="adm-input"
                      placeholder="Optional"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {result.error}
        </p>
      )}

      <div className="adm-actions">
        <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
          {pending ? "Saving…" : "Save attendance"}
        </button>
        {!future && (
          <button type="button" disabled={pending} onClick={markEveryonePresent} className="adm-btn">
            Mark everyone present
          </button>
        )}
        {result.ok && !pending && (
          <span role="status" className="adm-muted">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
