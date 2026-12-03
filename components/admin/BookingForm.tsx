"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { saveBookingAction } from "@/app/admin/actions";
import { serviceName, type Booking } from "@/lib/bookings";
import {
  menuItems,
  priceMenu,
  serviceDuration,
  timeSlots,
} from "@/lib/data";

type Props = {
  /** The booking to edit, or null to add a new one. */
  booking: Booking | null;
  defaults?: { date: string; time: string; stylist: string };
  /** Who can be chosen, with "Unassigned" first. */
  team: { id: string; label: string }[];
  /** The current person's name, and whether they can still be chosen. */
  stylistLabel: string;
  stylistAssigned: boolean;
};

export default function BookingForm({
  booking,
  defaults,
  team,
  stylistLabel,
  stylistAssigned,
}: Props) {
  const [state, save, pending] = useActionState(
    saveBookingAction.bind(null, booking?.id ?? null),
    {},
  );
  const service = booking?.service ?? "";
  // Kept as text so the field can be emptied while typing a new number.
  const [minutes, setMinutes] = useState(String(booking?.duration_min ?? 60));
  // Once the salon types a length, changing the treatment no longer resets it.
  const lengthEdited = useRef(false);
  const stylist = booking?.stylist ?? defaults?.stylist ?? "any";

  return (
    <form
      method="post"
      className="adm-card adm-form"
      // Submitting by hand keeps what was typed: React clears a form after
      // `action`, even when the server sends back a problem to fix.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const button = (e.nativeEvent as SubmitEvent).submitter;
        if (button instanceof HTMLButtonElement && button.name)
          data.set(button.name, button.value);
        startTransition(() => save(data));
      }}
    >
      <fieldset className="adm-fieldset">
        <legend>Appointment</legend>
        <label className="adm-field adm-wide">
          <span>Service</span>
          <select
            name="service"
            defaultValue={service}
            required
            onChange={(e) => {
              if (!lengthEdited.current) setMinutes(String(serviceDuration(e.target.value)));
            }}
          >
            <option value="" disabled>
              Choose a service
            </option>
            {service && !menuItems.some((s) => s.id === service) && (
              <option value={service}>{serviceName(service)}</option>
            )}
            {priceMenu.map((group) => (
              <optgroup key={group.id} label={group.title}>
                {group.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="adm-field">
          <span>Date</span>
          <input
            type="date"
            name="appointment_date"
            defaultValue={booking?.appointment_date ?? defaults?.date}
            min="2000-01-01"
            max="2100-12-31"
            required
          />
        </label>
        <label className="adm-field">
          <span>Time</span>
          <input
            type="time"
            name="appointment_time"
            list="adm-times"
            defaultValue={booking?.appointment_time ?? defaults?.time}
            required
          />
          <datalist id="adm-times">
            {timeSlots.map((time) => (
              <option key={time} value={time} />
            ))}
          </datalist>
        </label>
        <label className="adm-field">
          <span>Length (minutes)</span>
          <input
            type="number"
            name="duration_min"
            min={5}
            max={600}
            step={5}
            value={minutes}
            onChange={(e) => {
              lengthEdited.current = true;
              setMinutes(e.target.value);
            }}
            required
          />
        </label>
        <label className="adm-field">
          <span>Assigned to</span>
          <select name="stylist" defaultValue={stylist}>
            {/* A former team member can stay on an old booking, but not be picked. */}
            {stylist !== "any" && !stylistAssigned && (
              <option value={stylist} disabled>
                {stylistLabel}: choose someone else
              </option>
            )}
            {team.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id === "any" ? "Unassigned (needed before confirming)" : c.label}
              </option>
            ))}
          </select>
        </label>
        {!booking && (
          <label className="adm-field">
            <span>Save as</span>
            <select name="status" defaultValue="confirmed">
              <option value="confirmed">Confirmed</option>
              <option value="pending">New request</option>
            </select>
          </label>
        )}
      </fieldset>

      <fieldset className="adm-fieldset">
        <legend>Customer</legend>
        <label className="adm-field">
          <span>Name</span>
          <input
            name="name"
            defaultValue={booking?.name}
            maxLength={100}
            autoComplete="off"
            required
          />
        </label>
        <label className="adm-field">
          <span>Phone</span>
          <input
            type="tel"
            name="phone"
            defaultValue={booking?.phone}
            maxLength={40}
            autoComplete="off"
            placeholder="+971 5X XXX XXXX"
            required
          />
        </label>
        <label className="adm-field adm-wide">
          <span>Email (optional)</span>
          <input
            type="email"
            name="email"
            defaultValue={booking?.email ?? ""}
            maxLength={254}
            autoComplete="off"
          />
        </label>
        <label className="adm-field adm-wide">
          <span>Customer notes (optional)</span>
          <textarea
            name="notes"
            rows={3}
            defaultValue={booking?.notes ?? ""}
            maxLength={1000}
          />
        </label>
      </fieldset>

      {state.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {state.error}
        </p>
      )}
      <div className="adm-actions">
        <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
          {pending ? "Saving…" : booking ? "Save changes" : "Add booking"}
        </button>
        <Link
          href={booking ? `/admin/bookings/${booking.id}` : "/admin/bookings"}
          className="adm-btn"
        >
          Back
        </Link>
      </div>

      {/* Stays after the main button: Enter presses the first submit button. */}
      {state.clash && (
        <div role="alert" className="adm-alert adm-alert-warn">
          <p>{state.clash} Choose another time or team member, or save it anyway.</p>
          <button
            type="submit"
            name="force"
            value="yes"
            disabled={pending}
            className="adm-btn"
          >
            Save anyway
          </button>
        </div>
      )}
    </form>
  );
}
