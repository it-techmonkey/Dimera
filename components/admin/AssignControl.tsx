"use client";

import { useId, useState, useTransition } from "react";
import { assignAction, type ActionResult } from "@/app/admin/actions";

type Props = {
  id: string;
  /** Who has the booking now: a team id, "any", or a former team member's id. */
  current: string;
  /** Name shown for the current assignee, e.g. "Joy" or "Amira (former)". */
  currentLabel: string;
  /** Pending requests may also be set back to Unassigned. */
  canUnassign: boolean;
  team: { id: string; label: string }[];
  /** Hides the label when the page already says who it is for. */
  compact?: boolean;
};

export default function AssignControl({
  id,
  current,
  currentLabel,
  canUnassign,
  team,
  compact,
}: Props) {
  const selectId = useId();
  const choices = canUnassign
    ? [{ id: "any", label: "Unassigned" }, ...team]
    : team;
  const isChoice = choices.some((c) => c.id === current);
  // "" stands for "nobody chosen yet" (no current team member to show).
  const start = isChoice ? current : "";

  const [value, setValue] = useState(start);
  const [seen, setSeen] = useState(current);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});

  // The booking changed elsewhere (another tab, or after saving): follow it.
  if (seen !== current) {
    setSeen(current);
    setValue(start);
  }

  const changed = value !== "" && value !== current;

  const assign = (force = false) => {
    setResult({});
    startTransition(async () => {
      try {
        const next = await assignAction(id, current, value, force);
        startTransition(() => setResult(next));
      } catch {
        startTransition(() =>
          setResult({ error: "Could not reach the server. Refresh and try again." }),
        );
      }
    });
  };

  const name = choices.find((c) => c.id === value)?.label;

  return (
    <div className="adm-assign">
      <div className="adm-assign-row">
        <label htmlFor={selectId} className={compact ? "sr-only" : "adm-assign-label"}>
          Assigned to
        </label>
        <select
          id={selectId}
          value={value}
          disabled={pending}
          onChange={(e) => {
            setValue(e.target.value);
            setResult({});
          }}
          className="adm-input"
        >
          {!isChoice && (
            <option value="" disabled>
              {current === "any" ? "Choose a team member" : `${currentLabel}: choose someone`}
            </option>
          )}
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!changed || pending}
          onClick={() => assign()}
          className="adm-btn"
        >
          {pending
            ? "Saving…"
            : value === "any" && current !== "any"
              ? "Unassign"
              : current === "any" || !isChoice
                ? "Assign"
                : "Reassign"}
        </button>
      </div>

      {result.ok && !result.notice && !pending && (
        <p role="status" className="adm-muted">
          {value === "any" && current === "any" ? "Saved: now unassigned" : `Saved: assigned to ${name}`}
        </p>
      )}
      {result.notice && (
        <p role="status" className="adm-alert adm-alert-warn">
          {result.notice}
        </p>
      )}
      {result.error && (
        <p role="alert" className="adm-alert adm-alert-error">
          {result.error}
        </p>
      )}
      {result.clash && (
        <div role="alert" className="adm-alert adm-alert-warn">
          <p>{result.clash}</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => assign(true)}
            className="adm-btn"
          >
            Assign anyway
          </button>
        </div>
      )}
    </div>
  );
}
