import "server-only";
import { getSql } from "@/lib/db";
import { backupAddresses, isMissingTable, savedAddresses } from "@/lib/email/recipients";
import { requireAdmin } from "./auth";

/** Enough for a salon team, and well inside what one email may be sent to. */
export const MAX_ADDRESSES = 10;

/** The list for the Settings page. `ready` is false until the table exists. */
export async function getAlertSettings() {
  await requireAdmin();
  const backup = backupAddresses();
  try {
    return { ready: true, saved: await savedAddresses(), backup };
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return { ready: false, saved: [] as string[], backup };
  }
}

export async function addAlertAddress(email: string): Promise<"added" | "exists" | "full"> {
  await requireAdmin();
  const sql = getSql();
  const [added] = await sql`
    INSERT INTO notification_emails (email)
    SELECT ${email}::text
    WHERE (SELECT count(*) FROM notification_emails) < ${MAX_ADDRESSES}::int
    ON CONFLICT (email) DO NOTHING
    RETURNING email`;
  if (added) return "added";
  const [exists] = await sql`SELECT 1 FROM notification_emails WHERE email = ${email}`;
  return exists ? "exists" : "full";
}

/** False when the address was not on the list. */
export async function removeAlertAddress(email: string) {
  await requireAdmin();
  const sql = getSql();
  const rows = await sql`DELETE FROM notification_emails WHERE email = ${email} RETURNING email`;
  return rows.length > 0;
}
