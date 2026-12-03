import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin/auth";
import { firstParam } from "@/lib/admin/bookings";
import { getAttendanceMonth } from "@/lib/admin/attendance";
import {
  attendanceLabels,
  formatHours,
  isAttendanceStatus,
  minutesWorked,
} from "@/lib/attendance";
import { csvResponse } from "@/lib/csv";
import { parseMonth } from "@/lib/time";

/** Every attendance record in a month, one row each. */
export async function GET(request: NextRequest) {
  if (!(await isAdmin()))
    return new Response("Please sign in first.", { status: 401 });

  const month = parseMonth(firstParam(request.nextUrl.searchParams.get("month") ?? ""));
  const { staff, records } = await getAttendanceMonth(month);
  const name = new Map(staff.map((s) => [s.id, s.name]));
  const rows = [...records]
    .sort((a, b) => a.day.localeCompare(b.day) || (name.get(a.staff_id) ?? "").localeCompare(name.get(b.staff_id) ?? ""))
    .map((r) => {
      const minutes = minutesWorked(r.check_in, r.check_out);
      return [
        r.day,
        name.get(r.staff_id) ?? r.staff_id,
        isAttendanceStatus(r.status) ? attendanceLabels[r.status] : r.status,
        r.check_in,
        r.check_out,
        minutes ? formatHours(minutes) : "",
        r.note,
      ];
    });
  return csvResponse(
    [["Date", "Employee", "Status", "Check in", "Check out", "Hours", "Note"], ...rows],
    `dimera-attendance-${month}.csv`,
  );
}
