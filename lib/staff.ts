import "server-only";
import { cache } from "react";
import { getSql } from "@/lib/db";
import { fallbackRoster, makeRoster, type StaffRow } from "@/lib/roster";

/** Every person on the staff list, with dates and rates as text. */
export async function loadStaff(): Promise<StaffRow[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT id, name, title, phone, joined_on::text AS joined_on, day_off::int AS day_off,
           bookable, active, commission_rate::text AS commission_rate, sort_order
    FROM staff ORDER BY sort_order, name`;
  return rows as StaffRow[];
}

/**
 * The staff list as a roster. If it can't be read (for example before the
 * database upgrade has run) the original three team members are used, so
 * customers can still book.
 */
export const getRoster = cache(async () => {
  try {
    return makeRoster(await loadStaff());
  } catch (error) {
    console.error("[staff] could not read the staff list; using the default team", error);
    return fallbackRoster();
  }
});
