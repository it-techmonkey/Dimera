"use server";

import { requireAdmin } from "@/lib/admin/auth";
import {
  attempt,
  refreshAdmin,
  type ActionResult,
} from "@/lib/admin/action-utils";
import { addPayout, removePayout } from "@/lib/admin/commission";
import { parseAmount } from "@/lib/payments";
import { cleanText } from "@/lib/text";
import { isRealDate, salonToday } from "@/lib/time";

/** Records that commission was paid out to someone for a month. */
export async function recordPayoutAction(
  staffId: string,
  month: string,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? cleanText(value) : "";
  };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))) return { error: "Please choose a valid month." };
  const amount = parseAmount(text("amount"));
  if (amount === null || Number(amount) === 0)
    return { error: "Please enter the amount paid out, e.g. 450 or 450.50." };
  const paidOn = text("paid_on") || salonToday();
  if (!isRealDate(paidOn) || paidOn < "2000-01-01") return { error: "Please choose the date it was paid." };
  if (paidOn > salonToday()) return { error: "The payout date can't be in the future." };
  const note = text("note");
  if (note.length > 200) return { error: "The note is too long (200 characters at most)." };

  const result = await attempt(async () =>
    (await addPayout(String(staffId), month, amount, paidOn, note || null))
      ? { ok: true }
      : { error: "This person no longer exists. Please refresh the page." },
  );
  refreshAdmin();
  return result;
}

export async function removePayoutAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!/^\d{1,18}$/.test(String(id))) return { error: "Unknown payout." };
  const result = await attempt(async () =>
    (await removePayout(String(id)))
      ? { ok: true }
      : { error: "That payout was already removed. The page has been refreshed." },
  );
  refreshAdmin();
  return result;
}
