"use client";

import { useActionState } from "react";
import { savePhoneAction, type AccountResult } from "@/app/account/actions";

export default function PhoneForm({ phone }: { phone: string }) {
  const [state, save, pending] = useActionState(
    (previous: AccountResult, form: FormData) => savePhoneAction(previous, form),
    {},
  );

  return (
    <form action={save} className="acct-form">
      <label>
        <span>Phone</span>
        <input
          type="tel"
          name="phone"
          defaultValue={phone}
          autoComplete="tel"
          inputMode="tel"
          maxLength={40}
          placeholder="+971 5X XXX XXXX"
        />
      </label>
      <button type="submit" disabled={pending} className="acct-btn">
        {pending ? "Saving…" : "Save"}
      </button>
      {state.error && (
        <p role="alert" className="acct-error">
          {state.error}
        </p>
      )}
      {state.ok && !pending && (
        <p role="status" className="acct-muted">
          Saved. We&rsquo;ll fill this in when you book.
        </p>
      )}
    </form>
  );
}
