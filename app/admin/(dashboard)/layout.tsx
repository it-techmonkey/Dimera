import type { ReactNode } from "react";
import Link from "next/link";
import { logoutAction } from "@/app/admin/actions";
import AdminNav from "@/components/admin/AdminNav";
import { countPending } from "@/lib/admin/bookings";
import { countAwaitingPayment } from "@/lib/admin/payments";
import { emailConfigured } from "@/lib/email/send";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [pending, awaiting] = await Promise.all([
    countPending(),
    countAwaitingPayment(),
  ]);

  return (
    <>
      <header className="adm-header">
        <Link href="/admin" className="adm-wordmark">
          Dimera
        </Link>
        <AdminNav pending={pending} awaiting={awaiting} />
        <div className="adm-actions">
          <Link href="/admin/bookings/new" className="adm-btn adm-btn-primary">
            New booking
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="adm-btn">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="adm-main">
        {!emailConfigured() && (
          <p role="status" className="adm-alert adm-alert-warn">
            Email is not set up, so new bookings will not alert the salon and
            customers will not be emailed. Check the RESEND_API_KEY and
            EMAIL_FROM settings.
          </p>
        )}
        {children}
      </main>
    </>
  );
}
