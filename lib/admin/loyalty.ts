import "server-only";
import { getSql } from "@/lib/db";
import { cardSize, ordinal, positionOnCard, rewardForVisit } from "@/lib/loyalty";
import { requireAdmin } from "./auth";

/**
 * For each booking, which visit it is for that customer: the completed visits
 * before it, plus one. A customer is the account the booking belongs to, or
 * anyone with the same email, the same rule the customer's own account uses.
 * Bookings with neither are left out.
 */
export async function loyaltyVisits(ids: string[]) {
  const result = new Map<string, number>();
  if (ids.length === 0) return result;
  await requireAdmin();
  const rows = await getSql()`
    SELECT me.id::text AS id,
      (SELECT count(*)::int FROM reservations r
       WHERE r.status = 'completed' AND r.id <> me.id
         AND (r.appointment_date, r.appointment_time) < (me.appointment_date, me.appointment_time)
         AND ((me.customer_id IS NOT NULL AND r.customer_id = me.customer_id)
              OR (me.email IS NOT NULL AND lower(r.email) = lower(me.email)))) AS before
    FROM reservations me
    WHERE me.id = ANY(${ids}::uuid[]) AND (me.customer_id IS NOT NULL OR me.email IS NOT NULL)`;
  for (const r of rows) result.set(r.id as string, Number(r.before) + 1);
  return result;
}

/** A line for staff taking the payment, e.g. "Loyalty: their 3rd visit, 15% off." */
export function loyaltyNote(visit: number | undefined) {
  if (!visit) return null;
  const reward = rewardForVisit(visit);
  return reward
    ? `Loyalty reward: this is their ${ordinal(visit)} visit, ${reward.label}. Enter the amount after the reward.`
    : `Loyalty: their ${ordinal(visit)} visit (${positionOnCard(visit)} of ${cardSize} on the card).`;
}
