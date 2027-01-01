"use client";

import { useState, useTransition } from "react";
import {
  addAlertAddressAction,
  removeAlertAddressAction,
  testAlertAddressAction,
} from "@/app/admin/notification-actions";
import type { ActionResult } from "@/lib/admin/action-utils";

const OFFLINE = "Could not reach the server. Refresh and try again.";

export function AddAlertEmail() {
  const [email, setEmail] = useState("");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});

  return (
    <form
      method="post"
      className="adm-pay-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setResult({});
        startTransition(async () => {
          try {
            const next = await addAlertAddressAction(email);
            startTransition(() => {
              setResult(next);
              if (next.ok) setEmail("");
            });
          } catch {
            startTransition(() => setResult({ error: OFFLINE }));
          }
        });
      }}
    >
      <label className="adm-field adm-pay-wide">
        <span>Add an email address</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={254}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@example.com"
        />
      </label>
      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error adm-pay-wide">
          {result.error}
        </p>
      )}
      <div className="adm-actions adm-pay-wide">
        <button type="submit" disabled={pending} className="adm-btn adm-btn-primary">
          {pending ? "Adding…" : "Add email"}
        </button>
        {result.ok && !pending && (
          <span role="status" className="adm-muted">
            Added
          </span>
        )}
      </div>
    </form>
  );
}

/** "Send test" and "Remove" for one address. */
export function AlertEmailActions({ email, last }: { email: string; last: boolean }) {
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"test" | "remove">();
  const [message, setMessage] = useState<ActionResult>({});

  const run = (
    kind: "test" | "remove",
    work: (email: string) => Promise<ActionResult>,
  ) => {
    setBusy(kind);
    setMessage({});
    startTransition(async () => {
      try {
        const next = await work(email);
        startTransition(() => setMessage(next));
      } catch {
        startTransition(() => setMessage({ error: OFFLINE }));
      }
    });
  };

  return (
    <div className="adm-actions">
      <button
        type="button"
        disabled={pending}
        className="adm-btn"
        aria-label={`Send a test email to ${email}`}
        onClick={() => run("test", testAlertAddressAction)}
      >
        {pending && busy === "test" ? "Sending…" : "Send test"}
      </button>
      <button
        type="button"
        disabled={pending}
        className="adm-btn adm-btn-danger"
        aria-label={`Remove ${email}`}
        onClick={() => {
          const question = last
            ? `Remove ${email}? It is the last address on the list.`
            : `Stop sending booking emails to ${email}?`;
          if (window.confirm(question)) run("remove", removeAlertAddressAction);
        }}
      >
        {pending && busy === "remove" ? "Removing…" : "Remove"}
      </button>
      {message.ok && busy === "test" && !pending && (
        <span role="status" className="adm-muted">
          Test sent
        </span>
      )}
      {message.error && (
        <span role="alert" className="adm-danger">
          {message.error}
        </span>
      )}
    </div>
  );
}
