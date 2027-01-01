import type { Metadata } from "next";
import { AddAlertEmail, AlertEmailActions } from "@/components/admin/AlertEmails";
import { MAX_ADDRESSES, getAlertSettings } from "@/lib/admin/notifications";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { ready, saved, backup } = await getAlertSettings();

  return (
    <>
      <h1 className="adm-title">Settings</h1>

      <section className="adm-card">
        <h2 className="adm-heading">Booking emails</h2>
        <p className="adm-muted">
          Everyone on this list gets an email when a customer books on the
          website. You can add up to {MAX_ADDRESSES} addresses.
        </p>

        {!ready && (
          <p role="status" className="adm-alert adm-alert-warn">
            The database needs an update before addresses can be saved here. Run
            npm run db:setup.
          </p>
        )}

        {saved.length > 0 ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Email address</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {saved.map((email) => (
                  <tr key={email}>
                    <td data-label="Email address" style={{ overflowWrap: "anywhere" }}>
                      {email}
                    </td>
                    <td data-label="Actions">
                      <AlertEmailActions email={email} last={saved.length === 1} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : backup.length > 0 ? (
          <p className="adm-alert adm-alert-warn">
            The list is empty, so booking emails go to the address set up with the
            website: {backup.join(", ")}. Once you add an address here, only this
            list is used, so add that one too if it should keep getting them.
          </p>
        ) : (
          <p className="adm-alert adm-alert-warn">
            Nobody gets an email about new bookings yet.
            {ready && " Add an address below."}
          </p>
        )}

        {ready && saved.length < MAX_ADDRESSES && <AddAlertEmail />}
      </section>
    </>
  );
}
