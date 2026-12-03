import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin/auth";
import { firstParam } from "@/lib/admin/bookings";
import { exportPayments } from "@/lib/admin/payments";
import { serviceName } from "@/lib/bookings";
import { getRoster } from "@/lib/staff";
import { csvResponse } from "@/lib/csv";
import { methodLabels, type PaymentMethod } from "@/lib/payments";
import { parseMonth } from "@/lib/time";

/** The payments collected in a month, one row each. */
export async function GET(request: NextRequest) {
  if (!(await isAdmin()))
    return new Response("Please sign in first.", { status: 401 });

  const month = parseMonth(firstParam(request.nextUrl.searchParams.get("month") ?? ""));
  const roster = await getRoster();
  const rows = (await exportPayments(month)).map((b) => [
    b.paid_on,
    b.name,
    b.phone,
    serviceName(b.service),
    roster.name(b.stylist),
    methodLabels[b.payment_method as PaymentMethod] ?? b.payment_method,
    b.payment_amount,
    b.appointment_date,
  ]);
  return csvResponse(
    [
      ["Collected on", "Customer", "Phone", "Treatment", "Assigned to", "Method", "Amount (AED)", "Visit date"],
      ...rows,
    ],
    `dimera-payments-${month}.csv`,
  );
}
