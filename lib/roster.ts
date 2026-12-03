import { formerTeam, stylists } from "./data";

export type StaffRow = {
  id: string;
  name: string;
  title: string | null;
  phone: string | null;
  joined_on: string | null;
  /** Weekly day off, 0 (Sunday) to 6 (Saturday), or null for none. */
  day_off: number | null;
  /** Takes appointments: can be booked and assigned work. */
  bookable: boolean;
  active: boolean;
  /** Default commission, in percent. */
  commission_rate: string;
  sort_order: number;
};

/** Who works at the salon, and the lookups every screen needs. */
export type Roster = ReturnType<typeof makeRoster>;

export function makeRoster(rows: StaffRow[]) {
  const sorted = [...rows].sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
  );
  /** People who can be given a booking. */
  const team = sorted.filter((s) => s.active && s.bookable);
  const byId = new Map(sorted.map((s) => [s.id, s]));

  return {
    rows: sorted,
    team,
    artisanIds: team.map((s) => s.id),
    find: (id: string) => byId.get(id),

    /** True when a real, current team member has the booking. */
    isAssigned: (id: string) => team.some((s) => s.id === id),

    /** Who a booking is with, for the dashboard. */
    name(id: string) {
      if (id === "any") return "Unassigned";
      const s = byId.get(id);
      if (s) return s.active && s.bookable ? s.name : `${s.name} (inactive)`;
      return formerTeam[id] ? `${formerTeam[id]} (former)` : id;
    },

    /** Who a customer is told they will see. */
    customerName(id: string) {
      return id === "any" ? "First available team member" : this.name(id);
    },

    /** The choices for a team picker: the team, plus "Unassigned" when allowed. */
    choices: (withUnassigned: boolean) => [
      ...(withUnassigned ? [{ id: "any", label: "Unassigned" }] : []),
      ...team.map((s) => ({ id: s.id, label: s.name })),
    ],
  };
}

/** The three original team members, used before the staff list can be read. */
export const fallbackRoster = () =>
  makeRoster(
    stylists
      .filter((s) => s.id !== "any")
      .map((s, i) => ({
        id: s.id,
        name: s.name,
        title: null,
        phone: null,
        joined_on: null,
        day_off: null,
        bookable: true,
        active: true,
        commission_rate: "0",
        sort_order: i + 1,
      })),
  );
