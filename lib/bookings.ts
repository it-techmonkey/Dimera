import { formerTeam, menuItems, stylists, team } from "./data";

export const statuses = [
  "pending",
  "confirmed",
  "completed",
  "no_show",
  "cancelled",
  "declined",
] as const;

export type Status = (typeof statuses)[number];

export const statusLabels: Record<Status, string> = {
  pending: "New request",
  confirmed: "Confirmed",
  completed: "Completed",
  no_show: "No-show",
  cancelled: "Cancelled",
  declined: "Declined",
};

export const isStatus = (value: unknown): value is Status =>
  statuses.includes(value as Status);

/** The moves the salon can make from each status, including undoing a mistake. */
const transitions: Record<Status, Status[]> = {
  pending: ["confirmed", "declined", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled", "pending"],
  completed: ["confirmed"],
  no_show: ["confirmed"],
  cancelled: ["pending"],
  declined: ["pending"],
};

/** A visit can only be completed or missed once its day has arrived. */
export const nextStatuses = (from: Status, date: string, today: string) =>
  transitions[from].filter(
    (to) => (to !== "completed" && to !== "no_show") || date <= today,
  );

/** Only closed requests can be erased, so a live booking can't be lost by accident. */
export const canDelete = (status: Status) =>
  status === "declined" || status === "cancelled";

export type Booking = {
  id: string;
  created_at: string;
  service: string;
  stylist: string;
  appointment_date: string;
  appointment_time: string;
  name: string;
  email: string | null;
  phone: string;
  notes: string | null;
  admin_notes: string | null;
  source: string;
  status: Status;
  /** How long the visit takes, in minutes. */
  duration_min: number;
  /** AED collected for the visit, e.g. "150.00"; null until a payment is recorded. */
  payment_amount: string | null;
  payment_method: string | null;
  /** The day the money was collected, YYYY-MM-DD. */
  paid_on: string | null;
};

// Fall back to the stored id so old bookings survive menu or staff changes.
export const serviceName = (id: string) =>
  menuItems.find((s) => s.id === id)?.name ?? id;

/** Who a booking is with, for the dashboard. */
export const assigneeName = (id: string) =>
  id === "any"
    ? "Unassigned"
    : (stylists.find((s) => s.id === id)?.name ??
      (formerTeam[id] ? `${formerTeam[id]} (former)` : id));

/** Who a customer is told they will see. */
export const customerFacingName = (id: string) =>
  id === "any" ? "First available team member" : assigneeName(id);

/** True when a real, current team member has the booking. */
export const isAssigned = (id: string) => team.some((t) => t.id === id);

/** The choices for a team picker: the team, plus "Unassigned" when allowed. */
export const assigneeChoices = (withUnassigned: boolean) => [
  ...(withUnassigned ? [{ id: "any", label: "Unassigned" }] : []),
  ...team.map((t) => ({ id: t.id, label: t.name })),
];

/** Digits in the international form wa.me needs. Local UAE numbers get 971. */
export function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  if (/^05\d{8}$/.test(digits)) return `971${digits.slice(1)}`;
  if (/^5\d{8}$/.test(digits)) return `971${digits}`;
  return digits;
}
