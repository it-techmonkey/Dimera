"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/calendar", label: "Calendar" },
  { href: "/admin/bookings", label: "Bookings" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/attendance", label: "Attendance" },
  { href: "/admin/commission", label: "Commission" },
  { href: "/admin/staff", label: "Staff" },
  { href: "/admin/settings", label: "Settings" },
];

export default function AdminNav({
  pending,
  awaiting,
}: {
  pending: number;
  awaiting: number;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="adm-nav">
      {links.map(({ href, label }) => {
        const active =
          href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className="adm-nav-link"
          >
            {label}
            {href === "/admin" && pending > 0 && (
              <span className="adm-count">
                {pending}
                <span className="sr-only"> new requests</span>
              </span>
            )}
            {href === "/admin/payments" && awaiting > 0 && (
              <span className="adm-count">
                {awaiting}
                <span className="sr-only"> visits awaiting payment</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
