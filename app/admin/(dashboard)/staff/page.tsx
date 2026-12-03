import type { Metadata } from "next";
import Link from "next/link";
import StaffForm from "@/components/admin/StaffForm";
import { listStaffDetails } from "@/lib/admin/staff";
import { formatRate, weekdays } from "@/lib/commission";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  const staff = await listStaffDetails();

  return (
    <>
      <h1 className="adm-title">Staff</h1>
      <p className="adm-muted">
        Everyone who works at the salon. Attendance and commission are kept for
        each person. People who take appointments can be booked and given work.
      </p>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Day off</th>
              <th>Appointments</th>
              <th>Commission</th>
              <th>Upcoming</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td data-label="Name">
                  <Link href={`/admin/staff/${s.id}`} className="adm-link">
                    {s.name}
                  </Link>
                  {s.title && <span className="adm-sub">{s.title}</span>}
                </td>
                <td data-label="Phone">{s.phone || "–"}</td>
                <td data-label="Day off">
                  {s.day_off === null ? "–" : weekdays[s.day_off]}
                </td>
                <td data-label="Appointments">{s.bookable ? "Takes bookings" : "No bookings"}</td>
                <td data-label="Commission">
                  {Number(s.commission_rate) > 0 || Object.keys(s.rates).length > 0
                    ? formatRate(s.commission_rate) +
                      (Object.keys(s.rates).length > 0 ? " + custom" : "")
                    : "Not set"}
                </td>
                <td data-label="Upcoming">
                  {s.bookable ? `${s.upcoming} ${s.upcoming === 1 ? "booking" : "bookings"}` : "–"}
                </td>
                <td data-label="Status">
                  <span className={`adm-badge ${s.active ? "adm-badge-confirmed" : "adm-badge-cancelled"}`}>
                    {s.active ? "Active" : "Inactive"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="adm-card" id="add">
        <h2 className="adm-heading">Add an employee</h2>
        <StaffForm staff={null} />
      </section>
    </>
  );
}
