import "server-only";
import { getSql } from "@/lib/db";

export const isEmail = (value: string) =>
  value.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(value);

/** Addresses from ADMIN_NOTIFY_EMAIL (comma separated), the backup list. */
export const backupAddresses = () =>
  (process.env.ADMIN_NOTIFY_EMAIL ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter(isEmail);

/** True when the table hasn't been created yet (`npm run db:setup`). */
export const isMissingTable = (error: unknown) =>
  (error as { code?: string } | null)?.code === "42P01";

/** The list kept in the dashboard (Settings), oldest first. */
export async function savedAddresses(): Promise<string[]> {
  const sql = getSql();
  const rows = await sql`SELECT email FROM notification_emails ORDER BY created_at, email`;
  return rows.map((r) => r.email as string);
}

/**
 * Who is alerted about a new booking: the dashboard's list or, while that is
 * empty or can't be read, ADMIN_NOTIFY_EMAIL. Never throws.
 */
export async function salonAddresses(): Promise<string[]> {
  try {
    const saved = await savedAddresses();
    if (saved.length > 0) return saved;
  } catch (error) {
    console.error("[email] could not read the alert list, using ADMIN_NOTIFY_EMAIL", error);
  }
  return backupAddresses();
}
