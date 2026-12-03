import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StaffForm from "@/components/admin/StaffForm";
import { getStaffDetails } from "@/lib/admin/staff";
import { salonMonth } from "@/lib/time";

export const metadata: Metadata = { title: "Staff member" };

export default async function StaffMemberPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staff = await getStaffDetails((await params).id);
  if (!staff) notFound();

  return (
    <>
      <div className="adm-row">
        <h1 className="adm-title">{staff.name}</h1>
        <span className={`adm-badge ${staff.active ? "adm-badge-confirmed" : "adm-badge-cancelled"}`}>
          {staff.active ? "Active" : "Inactive"}
        </span>
      </div>
      <div className="adm-actions">
        <Link href={`/admin/attendance?view=month&staff=${staff.id}`} className="adm-btn">
          Attendance
        </Link>
        <Link href={`/admin/commission/${staff.id}?month=${salonMonth()}`} className="adm-btn">
          Commission statement
        </Link>
        {staff.bookable && (
          <Link href={`/admin/bookings?stylist=${staff.id}`} className="adm-btn">
            Their bookings ({staff.upcoming} upcoming)
          </Link>
        )}
      </div>
      <section className="adm-card">
        <StaffForm key={staff.id} staff={staff} />
      </section>
      <p className="adm-muted">
        To stop someone working here, untick &ldquo;Currently working here&rdquo;.
        Their attendance and commission history is kept. Someone with upcoming
        bookings can&rsquo;t be switched off until those are reassigned.
      </p>
    </>
  );
}
