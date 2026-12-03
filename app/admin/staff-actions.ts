"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import {
  attempt,
  refreshAdmin,
  type ActionResult,
} from "@/lib/admin/action-utils";
import {
  createStaff,
  getStaffDetails,
  updateStaff,
  type StaffInput,
} from "@/lib/admin/staff";
import { categories, parseRate } from "@/lib/commission";
import { cleanText } from "@/lib/text";
import { isRealDate } from "@/lib/time";

const GONE = "This person no longer exists. Please refresh the page.";

/** Adds a new employee when `id` is null, otherwise saves changes to that person. */
export async function saveStaffAction(
  id: string | null,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? cleanText(value) : "";
  };

  const name = text("name");
  if (!name || name.length > 60) return { error: "Please enter a name (up to 60 characters)." };
  const title = text("title");
  if (title.length > 60) return { error: "The job title is too long." };
  const phone = text("phone");
  if (phone.length > 40) return { error: "The phone number is too long." };
  const joined = text("joined_on");
  if (joined && (!isRealDate(joined) || joined < "2000-01-01"))
    return { error: "Please choose a valid start date." };
  const dayOffText = text("day_off");
  const dayOff = dayOffText === "" ? null : Number(dayOffText);
  if (dayOff !== null && !(Number.isInteger(dayOff) && dayOff >= 0 && dayOff <= 6))
    return { error: "Please choose a valid day off." };

  const rate = parseRate(text("commission_rate") || "0");
  if (rate === null)
    return { error: "Commission must be a percentage from 0 to 100, e.g. 30 or 12.5." };
  const rates: Record<string, string> = {};
  for (const c of categories) {
    const value = text(`rate_${c.id}`);
    if (value === "") continue;
    const parsed = parseRate(value);
    if (parsed === null)
      return { error: `Commission for ${c.title} must be a percentage from 0 to 100.` };
    rates[c.id] = parsed;
  }

  const input: StaffInput = {
    name,
    title: title || null,
    phone: phone || null,
    joined_on: joined || null,
    day_off: dayOff,
    bookable: form.get("bookable") === "yes",
    active: id === null ? true : form.get("active") === "yes",
    commission_rate: rate,
  };

  const result = await attempt(async () => {
    if (id === null) return { ok: true, id: await createStaff(input, rates) };
    const current = await getStaffDetails(String(id));
    if (!current) return { error: GONE };
    // Someone with upcoming bookings can't stop being bookable until those are moved.
    const stopping =
      (current.active && !input.active) || (current.bookable && !input.bookable);
    if (stopping && current.upcoming > 0)
      return {
        error: `${current.name} still has ${current.upcoming} upcoming ${current.upcoming === 1 ? "booking" : "bookings"}. Reassign ${current.upcoming === 1 ? "it" : "them"} first (Bookings, filtered by ${current.name}).`,
      };
    return (await updateStaff(current.id, input, rates))
      ? { ok: true, id: current.id }
      : { error: GONE };
  });

  refreshAdmin();
  if ("id" in result && result.id && id === null) redirect(`/admin/staff/${result.id}`);
  return result;
}
