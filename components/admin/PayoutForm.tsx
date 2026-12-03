"use client";

import { useState, useTransition } from "react";
import {
  recordPayoutAction,
  removePayoutAction,
} from "@/app/admin/commission-actions";
import type { ActionResult } from "@/lib/admin/action-utils";

export function PayoutForm({
  staffId,
  month,
  suggested,
  today,
}: {
  staffId: string;
  month: string;
  /** The balance still owed, e.g. "450.00", or "" when nothing is. */
  suggested: string;
  today: string;
}) {
  const [amount, setAmount] = useState(suggested);
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});
  const [seen, setSeen] = useState(suggested);
  // The balance changed (a payout was saved or removed): offer the new balance.
  if (seen !== suggested) {
    setSeen(suggested);
    setAmount(suggested);
  }

  return (
    <form
      method="post"
      className="adm-pay-form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        data.set("amount", amount);
        data.set("paid_on", paidOn);
        data.set("note", note);
        setResult({});
        startTransition(async () => {
          try {
            const next = await recordPayoutAction(staffId, month, {}, data);
            startTransition(() => {
              setResult(next);
              if (next.ok) setNote("");
            });
          } catch {
            startTransition(() => setResult({ error: "Could not reach the server. Refresh and try again." }));
          }
        });
      }}
    >
      <label className="adm-field">
        <span>Amount paid out (AED)</span>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" maxLength={12} placeholder="e.g. 450" />
      </label>
      <label className="adm-field">
        <span>Paid on</span>
        <input type="date" value={paidOn} max={today} min="2000-01-01" onChange={(e) => setPaidOn(e.target.value)} required />
      </label>
      <label className="adm-field">
        <span>Note (optional)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} autoComplete="off" placeholder="e.g. Bank transfer" />
      </label>
      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error adm-pay-wide">
          {result.error}
        </p>
      )}
      <div className="adm-actions adm-pay-wide">
        <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
          {pending ? "Saving…" : "Record payout"}
        </button>
        {result.ok && !pending && (
          <span role="status" className="adm-muted">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}

export function RemovePayoutButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        className="adm-btn adm-btn-danger"
        onClick={() => {
          if (!window.confirm("Remove this payout record?")) return;
          startTransition(async () => {
            const r = await removePayoutAction(id);
            startTransition(() => setError(r.error));
          });
        }}
      >
        {pending ? "Removing…" : "Remove"}
      </button>
      {error && (
        <span role="alert" className="adm-danger">
          {error}
        </span>
      )}
    </>
  );
}

export function PrintButton() {
  return (
    <button type="button" className="adm-btn" onClick={() => window.print()}>
      Print
    </button>
  );
}
