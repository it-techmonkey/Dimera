"use server";

import { requireAdmin } from "@/lib/admin/auth";
import {
  attempt,
  refreshAdmin,
  type ActionResult,
} from "@/lib/admin/action-utils";
import { saveAttendanceDay, staffIds, type Entry } from "@/lib/admin/attendance";
import {
  isAttendanceStatus,
  isTime,
  isWorking,
  minutesWorked,
} from "@/lib/attendance";
import { cleanText } from "@/lib/text";
import { isRealDate, salonToday } from "@/lib/time";

/** Saves the attendance sheet for one day. Fields are status_<id>, in_<id>, out_<id>, note_<id>. */
export async function saveAttendanceAction(
  date: string,
  _previous: ActionResult,
  form: FormData,
): Promise<ActionResult> {
  await requireAdmin();
  if (typeof date !== "string" || !isRealDate(date) || date < "2000-01-01" || date > "2100-12-31")
    return { error: "Please choose a valid date." };

  const field = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? cleanText(value) : "";
  };
  const future = date > salonToday();

  const result = await attempt(async () => {
    const known = new Set(await staffIds());
    const entries: Entry[] = [];
    for (const key of form.keys()) {
      const m = /^status_(.+)$/.exec(key);
      if (!m) continue;
      const id = m[1];
      if (!known.has(id)) return { error: "Someone on this sheet no longer exists. Please refresh the page." };
      const status = field(key);
      if (status === "") {
        entries.push({ staff_id: id, status: null, check_in: null, check_out: null, note: null });
        continue;
      }
      if (!isAttendanceStatus(status)) return { error: "Please choose a valid status." };
      if (future && isWorking(status))
        return { error: "A day that hasn't happened yet can only be marked as leave, absent or day off." };

      // Times only mean something when the person was at work.
      const checkIn = isWorking(status) ? field(`in_${id}`) : "";
      const checkOut = isWorking(status) ? field(`out_${id}`) : "";
      if ((checkIn && !isTime(checkIn)) || (checkOut && !isTime(checkOut)))
        return { error: "Please enter times as hours and minutes." };
      if (checkIn && checkOut && minutesWorked(checkIn, checkOut) === null)
        return { error: "Check-out must be later than check-in on the same day." };
      const note = field(`note_${id}`);
      if (note.length > 200) return { error: "A note is too long (200 characters at most)." };
      entries.push({ staff_id: id, status, check_in: checkIn || null, check_out: checkOut || null, note: note || null });
    }
    await saveAttendanceDay(date, entries);
    return { ok: true };
  });

  refreshAdmin();
  return result;
}
