import type { Metadata } from "next";
import BookingForm from "@/components/admin/BookingForm";
import { requireAdmin } from "@/lib/admin/auth";
import {
  dateParam,
  firstParam,
  type SearchParams,
} from "@/lib/admin/bookings";
import { getRoster } from "@/lib/staff";
import { salonToday } from "@/lib/time";

export const metadata: Metadata = { title: "New booking" };

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const stylist = firstParam(params.stylist);
  const roster = await getRoster();

  // The calendar links here with the chosen slot.
  const defaults = {
    date: dateParam(params.date) || salonToday(),
    time: firstParam(params.time).slice(0, 5),
    stylist: roster.isAssigned(stylist) ? stylist : "any",
  };

  return (
    <>
      <h1 className="adm-title">New booking</h1>
      <BookingForm
        key={JSON.stringify(defaults)}
        booking={null}
        defaults={defaults}
        team={roster.choices(true)}
        stylistLabel={roster.name(defaults.stylist)}
        stylistAssigned={roster.isAssigned(defaults.stylist)}
      />
    </>
  );
}
