import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BookingForm from "@/components/admin/BookingForm";
import { getBooking } from "@/lib/admin/bookings";
import { getRoster } from "@/lib/staff";

export const metadata: Metadata = { title: "Edit booking" };

export default async function EditBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const booking = await getBooking((await params).id);
  if (!booking) notFound();
  const roster = await getRoster();

  return (
    <>
      <h1 className="adm-title">Edit or reschedule</h1>
      <BookingForm
        booking={booking}
        team={roster.choices(true)}
        stylistLabel={roster.name(booking.stylist)}
        stylistAssigned={roster.isAssigned(booking.stylist)}
      />
    </>
  );
}
