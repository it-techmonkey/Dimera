"use client";

import { useState, useTransition } from "react";
import {
  recordPaymentAction,
  removePaymentAction,
  type ActionResult,
} from "@/app/admin/actions";
import { methodLabels, paymentMethods } from "@/lib/payments";

type Props = {
  id: string;
  /** The payment on record, or null when nothing has been collected yet. */
  current: { amount: string; method: string; paid_on: string } | null;
  /** The amount to start with when the price list has a single price. */
  suggested: string;
  hint: string | null;
  today: string;
  /** Show "also mark the visit completed" (a confirmed visit that has happened). */
  canComplete: boolean;
  /** The loyalty visit and any reward, for staff working out the amount. */
  loyalty?: string | null;
  compact?: boolean;
};

/** "150.00" → "150", "150.50" → "150.50". */
const plain = (amount: string) =>
  Number.isInteger(Number(amount)) ? String(Number(amount)) : Number(amount).toFixed(2);

export default function PaymentForm({
  id,
  current,
  suggested,
  hint,
  today,
  canComplete,
  loyalty,
  compact,
}: Props) {
  const start = {
    amount: current ? plain(current.amount) : suggested,
    method: current?.method ?? "cash",
    paidOn: current?.paid_on ?? today,
  };
  const [amount, setAmount] = useState(start.amount);
  const [method, setMethod] = useState(start.method);
  const [paidOn, setPaidOn] = useState(start.paidOn);
  const [complete, setComplete] = useState(true);
  const [result, setResult] = useState<ActionResult>({});
  const [pending, startTransition] = useTransition();

  // The booking changed (saved here, or in another tab): show what is on
  // record now, but keep any message about what just happened.
  const signature = `${current?.amount}|${current?.method}|${current?.paid_on}`;
  const [seen, setSeen] = useState(signature);
  if (seen !== signature) {
    setSeen(signature);
    setAmount(start.amount);
    setMethod(start.method);
    setPaidOn(start.paidOn);
  }

  const waived = method === "waived";

  const run = (work: () => Promise<ActionResult>) => {
    setResult({});
    startTransition(async () => {
      try {
        const next = await work();
        startTransition(() => setResult(next));
      } catch {
        startTransition(() =>
          setResult({ error: "Could not reach the server. Refresh and try again." }),
        );
      }
    });
  };

  const save = () => {
    const data = new FormData();
    data.set("amount", amount);
    data.set("method", method);
    data.set("paid_on", paidOn);
    if (complete && canComplete && !current) data.set("complete", "yes");
    run(() => recordPaymentAction(id, current?.amount ?? "", {}, data));
  };

  const remove = () => {
    if (
      !current ||
      !window.confirm(
        "Remove this payment record? Use this if it was entered by mistake or the money was refunded.",
      )
    )
      return;
    run(() => removePaymentAction(id, current.amount));
  };

  return (
    <form
      method="post"
      className={`adm-pay-form ${compact ? "adm-pay-compact" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="adm-field">
        <span>Amount collected (AED)</span>
        <input
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          disabled={waived}
          value={waived ? "" : amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={waived ? "0" : "e.g. 150"}
          maxLength={12}
        />
      </label>
      <label className="adm-field">
        <span>How it was paid</span>
        <select
          name="method"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
        >
          {paymentMethods.map((m) => (
            <option key={m} value={m}>
              {methodLabels[m]}
            </option>
          ))}
        </select>
      </label>
      <label className="adm-field">
        <span>Collected on</span>
        <input
          type="date"
          name="paid_on"
          max={today}
          min="2000-01-01"
          value={paidOn}
          onChange={(e) => setPaidOn(e.target.value)}
          required
        />
      </label>

      {hint && !waived && <p className="adm-muted adm-pay-wide">{hint}</p>}
      {loyalty && <p className="adm-loyalty adm-pay-wide">{loyalty}</p>}

      {canComplete && !current && (
        <label className="adm-check adm-pay-wide">
          <input
            type="checkbox"
            name="complete"
            checked={complete}
            onChange={(e) => setComplete(e.target.checked)}
          />
          Also mark the visit as completed
        </label>
      )}

      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error adm-pay-wide">
          {result.error}
        </p>
      )}

      <div className="adm-actions adm-pay-wide">
        <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
          {pending
            ? "Saving…"
            : current
              ? "Update payment"
              : waived
                ? "Mark as no charge"
                : "Record as collected"}
        </button>
        {current && (
          <button
            type="button"
            disabled={pending}
            onClick={remove}
            className="adm-btn adm-btn-danger"
          >
            Remove record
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
