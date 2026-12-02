"use client";

import { useState, useTransition } from "react";
import { setStatusAction, type ActionResult } from "@/app/admin/actions";
import type { Status } from "@/lib/bookings";

const labels: Record<Status, string> = {
  pending: "Move back to new requests",
  confirmed: "Confirm",
  completed: "Mark completed",
  no_show: "Mark no-show",
  cancelled: "Cancel booking",
  declined: "Decline",
};

type Props = {
  id: string;
  status: Status;
  /** Which changes to offer, in order. */
  options: Status[];
  /** False while nobody is assigned: confirming is then not allowed. */
  canConfirm?: boolean;
};

export default function StatusActions({
  id,
  status,
  options,
  canConfirm = true,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});

  const change = (to: Status, force = false) => {
    if (
      (to === "cancelled" || to === "declined") &&
      !window.confirm(
        to === "declined" ? "Decline this request?" : "Cancel this booking?",
      )
    )
      return;
    setResult({});
    startTransition(async () => {
      try {
        const next = await setStatusAction(id, status, to, force);
        startTransition(() => setResult(next));
      } catch {
        startTransition(() =>
          setResult({ error: "Could not reach the server. Refresh and try again." }),
        );
      }
    });
  };

  return (
    <div className="adm-status-actions">
      <div className="adm-actions">
        {options.map((to) => (
          <button
            key={to}
            type="button"
            disabled={pending || (to === "confirmed" && !canConfirm)}
            onClick={() => change(to)}
            className={`adm-btn ${
              to === "confirmed" || to === "completed"
                ? "adm-btn-primary"
                : to === "declined" || to === "cancelled"
                  ? "adm-btn-danger"
                  : ""
            }`}
          >
            {/* From a finished visit, "confirm" undoes the outcome. */}
            {to === "confirmed" && status !== "pending"
              ? "Undo, back to confirmed"
              : labels[to]}
          </button>
        ))}
      </div>
      {!canConfirm && options.includes("confirmed") && (
        <p className="adm-muted">Choose a team member before confirming.</p>
      )}
      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {result.error}
        </p>
      )}
      {result.notice && (
        <p role="status" className="adm-alert adm-alert-warn">
          {result.notice}
        </p>
      )}
      {result.clash && (
        <div role="alert" className="adm-alert adm-alert-warn">
          <p>{result.clash}</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => change("confirmed", true)}
            className="adm-btn"
          >
            Confirm anyway
          </button>
        </div>
      )}
    </div>
  );
}
