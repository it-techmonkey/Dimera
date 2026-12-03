import "server-only";
import { getSql } from "@/lib/db";
import {
  checkSlot,
  freeArtisans,
  toMinutes,
  type Block,
} from "@/lib/availability";
import { getRoster } from "@/lib/staff";

type Sql = ReturnType<typeof getSql>;

/** Changes whenever any booking holding time on `date` is added, moved or freed. */
const dayVersion = (sql: Sql, date: string) => sql`
  SELECT coalesce(md5(string_agg(
    concat_ws('|', id, stylist, appointment_time, duration_min), ',' ORDER BY id
  )), '')
  FROM reservations
  WHERE appointment_date = ${date}::date
    AND status IN ('pending', 'confirmed', 'completed')`;

/** Every booking that holds time on `date`, and the version of the day it shows.
 * One statement, so the bookings and the version are from the same instant. */
const dayQuery = (sql: Sql, date: string) => sql`
    SELECT (${dayVersion(sql, date)}) AS version, (
      SELECT coalesce(json_agg(json_build_object(
        'stylist', stylist, 'time', appointment_time, 'minutes', duration_min
      )), '[]'::json)
      FROM reservations
      WHERE appointment_date = ${date}::date
        AND status IN ('pending', 'confirmed', 'completed')
    ) AS bookings`;

function parseDay([row]: Record<string, unknown>[]) {
  const bookings = row.bookings as {
    stylist: string;
    time: string;
    minutes: number;
  }[];
  const blocks: Block[] = bookings.map((b) => {
    const start = toMinutes(b.time);
    return { stylist: b.stylist, start, end: start + b.minutes };
  });
  return { version: row.version as string, blocks };
}

export type NewRequest = {
  service: string;
  stylist: string;
  date: string;
  time: string;
  minutes: number;
  name: string;
  email: string;
  phone: string;
  notes: string | null;
  /** The signed-in customer making the booking, if any. */
  customerId?: string | null;
};

/** How long to keep trying while other customers book the same day. */
const GIVE_UP_AFTER_MS = 8000;

/**
 * Saves a website request only if the time is still free. Returns the new
 * booking's id, or null when the slot is taken.
 *
 * The day is read and checked, then saved only if it hasn't changed since and
 * nobody else is saving to it, so two customers choosing the same slot at the
 * same moment can't both get it. Otherwise the latest day comes back with the
 * failed save, to be checked again.
 *
 * Nobody waits for the lock. In a queue, every save would make everyone behind
 * it out of date, and each would still use a full turn to find that out.
 */
export async function insertIfFree(r: NewRequest): Promise<string | null> {
  const sql = getSql();
  const start = toMinutes(r.time);
  const artisans = (await getRoster()).artisanIds;

  const giveUpAt = Date.now() + GIVE_UP_AFTER_MS;
  let day = parseDay(await dayQuery(sql, r.date));

  do {
    const { version, blocks } = day;
    if (!checkSlot(blocks, r.stylist, start, start + r.minutes, artisans).ok)
      return null;

    // Taking the lock is its own statement, so the insert gets a fresh snapshot
    // that includes whatever the previous holder committed. The setting passes
    // the outcome along and lasts only for this transaction.
    const [, rows, latest] = await sql.transaction([
      sql`
        SELECT set_config('dimera.day_locked', CASE
          WHEN (${dayVersion(sql, r.date)}) = ${version}::text
          THEN pg_try_advisory_xact_lock(hashtext(${"slots:" + r.date}))::text
          ELSE 'false' END, true)`,
      sql`
        INSERT INTO reservations
          (service, stylist, appointment_date, appointment_time, duration_min,
           name, email, phone, notes, customer_id)
        SELECT ${r.service}, ${r.stylist}, ${r.date}::date, ${r.time}, ${r.minutes}::int,
               ${r.name}, ${r.email}, ${r.phone}, ${r.notes}, ${r.customerId ?? null}::uuid
        WHERE current_setting('dimera.day_locked') = 'true'
          AND (${dayVersion(sql, r.date)}) = ${version}::text
        RETURNING id`,
      dayQuery(sql, r.date),
    ]);
    if (rows.length > 0) return rows[0].id as string;
    day = parseDay(latest);
    await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 40));
  } while (Date.now() < giveUpAt);
  throw new Error(`${r.date} kept changing while a booking was being saved`);
}

/** For each start time on `date`, which artisans could take `minutes`. */
export async function freeArtisansByTime(
  date: string,
  minutes: number,
  times: readonly string[],
  isClosed: (time: string) => boolean,
  artisans: string[],
) {
  const { blocks } = parseDay(await dayQuery(getSql(), date));
  return Object.fromEntries(
    times.map((time) => {
      const start = toMinutes(time);
      return [
        time,
        isClosed(time) ? [] : freeArtisans(blocks, start, start + minutes, artisans),
      ];
    }),
  );
}
