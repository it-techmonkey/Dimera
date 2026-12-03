import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin/auth";
import { exportBookings, parseFilters } from "@/lib/admin/bookings";
import { serviceName, statusLabels } from "@/lib/bookings";
import { getRoster } from "@/lib/staff";
import { csvResponse } from "@/lib/csv";
import { methodLabels, type PaymentMethod } from "@/lib/payments";
import { formatTimestamp, salonToday } from "@/lib/time";

export async function GET(request: NextRequest) {
  if (!(await isAdmin()))
    return new Response("Please sign in first.", { status: 401 });

  const filters = parseFilters(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const header = [
    "Date",
    "Time",
    "Status",
    "Service",
    "Assigned to",
    "Name",
    "Phone",
    "Email",
    "Customer notes",
    "Private notes",
    "Source",
    "Created",
    "Paid (AED)",
    "Payment method",
    "Collected on",
  ];
  const roster = await getRoster();
  const rows = (await exportBookings(filters)).map((b) => [
    b.appointment_date,
    b.appointment_time,
    statusLabels[b.status] ?? b.status,
    serviceName(b.service),
    roster.name(b.stylist),
    b.name,
    b.phone,
    b.email,
    b.notes,
    b.admin_notes,
    b.source,
    formatTimestamp(b.created_at),
    b.payment_amount,
    methodLabels[b.payment_method as PaymentMethod] ?? b.payment_method,
    b.paid_on,
  ]);
  return csvResponse([header, ...rows], `dimera-bookings-${salonToday()}.csv`);
}
