import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin/auth";
import { firstParam } from "@/lib/admin/bookings";
import { exportCommission } from "@/lib/admin/commission";
import { serviceName } from "@/lib/bookings";
import { csvResponse } from "@/lib/csv";
import { getRoster } from "@/lib/staff";
import { parseMonth } from "@/lib/time";

/** Every commissionable payment in a month (optionally one person's), one row each. */
export async function GET(request: NextRequest) {
  if (!(await isAdmin()))
    return new Response("Please sign in first.", { status: 401 });

  const params = request.nextUrl.searchParams;
  const month = parseMonth(firstParam(params.get("month") ?? ""));
  const staff = firstParam(params.get("staff") ?? "").slice(0, 60) || null;
  const roster = await getRoster();
  const rows = (await exportCommission(month, staff)).map((l) => [
    roster.name(l.commission_staff),
    l.paid_on,
    l.name,
    serviceName(l.service),
    l.payment_amount,
    l.rate,
    l.commission,
  ]);
  return csvResponse(
    [["Employee", "Collected on", "Customer", "Treatment", "Collected (AED)", "Rate (%)", "Commission (AED)"], ...rows],
    `dimera-commission-${month}${staff ? `-${staff}` : ""}.csv`,
  );
}
