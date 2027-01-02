"use server";

import { requireAdmin } from "@/lib/admin/auth";
import {
  attempt,
  refreshAdmin,
  type ActionResult,
} from "@/lib/admin/action-utils";
import {
  MAX_ADDRESSES,
  addAlertAddress,
  getAlertSettings,
  removeAlertAddress,
} from "@/lib/admin/notifications";
import { isEmail, isMissingTable } from "@/lib/email/recipients";
import { sendEmail } from "@/lib/email/send";
import { testAlertEmail } from "@/lib/email/templates";
import { cleanText } from "@/lib/text";

/** Adds someone to the new-booking alerts. */
export async function addAlertAddressAction(value: string): Promise<ActionResult> {
  await requireAdmin();
  const email = cleanText(String(value)).toLowerCase();
  if (!isEmail(email))
    return { error: "Please enter one valid email address, e.g. name@example.com." };

  const result = await attempt<ActionResult>(async () => {
    try {
      const outcome = await addAlertAddress(email);
      if (outcome === "exists") return { error: `${email} is already on the list.` };
      if (outcome === "full")
        return { error: `The list is full (${MAX_ADDRESSES} addresses). Remove one first.` };
      return { ok: true };
    } catch (error) {
      if (isMissingTable(error))
        return { error: "The database needs an update first: run npm run db:setup." };
      throw error;
    }
  });
  refreshAdmin();
  return result;
}

export async function removeAlertAddressAction(email: string): Promise<ActionResult> {
  await requireAdmin();
  const result = await attempt<ActionResult>(async () =>
    (await removeAlertAddress(String(email)))
      ? { ok: true }
      : { error: "That address was already removed. The page has been refreshed." },
  );
  refreshAdmin();
  return result;
}

/** Sends a test message, only ever to an address that already gets the alerts. */
export async function testAlertAddressAction(email: string): Promise<ActionResult> {
  await requireAdmin();
  return attempt<ActionResult>(async () => {
    const { saved } = await getAlertSettings();
    const to = saved.find((a) => a === String(email));
    if (!to) return { error: "That address is no longer on the list. Please refresh the page." };
    const sent = await sendEmail({ to, ...testAlertEmail() });
    return sent.ok ? { ok: true } : { error: `Not sent: ${sent.error}` };
  });
}
