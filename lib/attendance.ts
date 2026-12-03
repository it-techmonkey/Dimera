export const attendanceStatuses = [
  "present",
  "late",
  "half_day",
  "absent",
  "leave",
  "day_off",
] as const;

export type AttendanceStatus = (typeof attendanceStatuses)[number];

export const attendanceLabels: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  half_day: "Half day",
  absent: "Absent",
  leave: "On leave",
  day_off: "Day off",
};

/** One or two characters for the month grid. */
export const attendanceShort: Record<AttendanceStatus, string> = {
  present: "P",
  late: "L",
  half_day: "H",
  absent: "A",
  leave: "Lv",
  day_off: "Off",
};

export const isAttendanceStatus = (value: unknown): value is AttendanceStatus =>
  attendanceStatuses.includes(value as AttendanceStatus);

/** Statuses where the person was at work, so times and hours make sense. */
export const isWorking = (status: string) =>
  status === "present" || status === "late" || status === "half_day";

/** Statuses that mean the person is not available for bookings that day. */
export const isUnavailable = (status: string) =>
  status === "absent" || status === "leave" || status === "day_off";

export const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Minutes between two HH:MM times, or null when either is missing or out is not later. */
export function minutesWorked(checkIn: string | null, checkOut: string | null) {
  if (!checkIn || !checkOut || !isTime(checkIn) || !isTime(checkOut)) return null;
  const n = minutes(checkOut) - minutes(checkIn);
  return n > 0 ? n : null;
}

/** 495 → "8h 15m", 120 → "2h", 45 → "45m". */
export function formatHours(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ") || "0h";
}
