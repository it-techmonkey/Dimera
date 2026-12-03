"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import { saveStaffAction } from "@/app/admin/staff-actions";
import { categories, weekdays } from "@/lib/commission";
import type { StaffDetails } from "@/lib/admin/staff";

type Props = {
  /** The person to edit, or null to add a new employee. */
  staff: StaffDetails | null;
};

/** "30.00" → "30", "12.50" → "12.5". */
const plain = (rate: string) => String(Number(rate));

export default function StaffForm({ staff }: Props) {
  const [state, save, pending] = useActionState(
    saveStaffAction.bind(null, staff?.id ?? null),
    {},
  );

  return (
    <form
      method="post"
      className="adm-form"
      // Submitting by hand keeps what was typed if the server sends back a problem.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => save(data));
      }}
    >
      <fieldset className="adm-fieldset">
        <legend>Details</legend>
        <label className="adm-field">
          <span>Name</span>
          <input name="name" defaultValue={staff?.name} maxLength={60} required autoComplete="off" />
        </label>
        <label className="adm-field">
          <span>Job title (optional)</span>
          <input name="title" defaultValue={staff?.title ?? ""} maxLength={60} autoComplete="off" placeholder="e.g. Nail artist, Receptionist" />
        </label>
        <label className="adm-field">
          <span>Phone (optional)</span>
          <input type="tel" name="phone" defaultValue={staff?.phone ?? ""} maxLength={40} autoComplete="off" />
        </label>
        <label className="adm-field">
          <span>Started on (optional)</span>
          <input type="date" name="joined_on" defaultValue={staff?.joined_on ?? ""} min="2000-01-01" />
        </label>
        <label className="adm-field">
          <span>Weekly day off</span>
          <select name="day_off" defaultValue={staff?.day_off === null || staff?.day_off === undefined ? "" : String(staff.day_off)}>
            <option value="">None</option>
            {weekdays.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <div className="adm-field">
          <span>Appointments</span>
          <label className="adm-check">
            <input type="checkbox" name="bookable" value="yes" defaultChecked={staff ? staff.bookable : true} />
            Takes appointments (can be booked and given work)
          </label>
          {staff && (
            <label className="adm-check">
              <input type="checkbox" name="active" value="yes" defaultChecked={staff.active} />
              Currently working here
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="adm-fieldset">
        <legend>Commission</legend>
        <label className="adm-field adm-wide">
          <span>Default commission (% of the money collected for their visits)</span>
          <input name="commission_rate" inputMode="decimal" defaultValue={staff ? plain(staff.commission_rate) : "0"} maxLength={6} autoComplete="off" />
        </label>
        <p className="adm-muted adm-wide">
          Different rate for a type of treatment? Fill it in below. Leave it blank
          to use the default.
        </p>
        {categories.map((c) => (
          <label key={c.id} className="adm-field">
            <span>{c.title} (%)</span>
            <input
              name={`rate_${c.id}`}
              inputMode="decimal"
              defaultValue={staff?.rates[c.id] ? plain(staff.rates[c.id]) : ""}
              maxLength={6}
              autoComplete="off"
              placeholder="default"
            />
          </label>
        ))}
      </fieldset>

      {state.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {state.error}
        </p>
      )}

      <div className="adm-actions">
        <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
          {pending ? "Saving…" : staff ? "Save changes" : "Add employee"}
        </button>
        {staff && (
          <Link href="/admin/staff" className="adm-btn">
            Back to staff
          </Link>
        )}
        {state.ok && !pending && staff && (
          <span role="status" className="adm-muted">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}
