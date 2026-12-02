import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Pager } from "@/components/admin/ui";
import {
  listCustomers,
  parseFilters,
  type SearchParams,
} from "@/lib/admin/bookings";
import { formatAed } from "@/lib/payments";
import { formatShortDate } from "@/lib/time";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);
  const { q } = filters;
  const { rows, count, page, pages } = await listCustomers(q, filters.page);

  return (
    <>
      <h1 className="adm-title">Customers</h1>
      <Form key={q} action="/admin/customers" className="adm-card adm-filters">
        <label className="adm-field">
          <span>Search</span>
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder="Name, phone or email"
          />
        </label>
        <div className="adm-actions">
          <button type="submit" className="adm-btn adm-btn-primary">
            Search
          </button>
          {q && (
            <Link href="/admin/customers" className="adm-btn">
              Clear
            </Link>
          )}
        </div>
      </Form>

      <p className="adm-muted">
        {count} {count === 1 ? "customer" : "customers"}, matched by phone
        number
      </p>
      {rows.length > 0 ? (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Bookings</th>
                <th>Completed</th>
                <th>No-shows</th>
                <th>Last visit</th>
                <th>Next visit</th>
                <th className="adm-num">Total paid</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.phone}>
                  <td data-label="Customer">
                    <Link
                      href={`/admin/bookings?${new URLSearchParams({
                        // The last 9 digits find every way the number was typed.
                        q: c.phone.replace(/\D/g, "").slice(-9),
                      })}`}
                      className="adm-link"
                    >
                      {c.name}
                    </Link>
                    <span className="adm-sub">
                      {c.phone}
                      {c.email && ` · ${c.email}`}
                    </span>
                  </td>
                  <td data-label="Bookings">{c.bookings}</td>
                  <td data-label="Completed">{c.completed}</td>
                  <td data-label="No-shows">{c.no_shows}</td>
                  <td data-label="Last visit">
                    {c.last_visit ? formatShortDate(c.last_visit) : "None"}
                  </td>
                  <td data-label="Next visit">
                    {c.next_visit ? formatShortDate(c.next_visit) : "None"}
                  </td>
                  <td data-label="Total paid" className="adm-num">
                    {Number(c.paid) > 0 ? formatAed(c.paid) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="adm-empty">No customers match.</p>
      )}
      <Pager
        page={page}
        pages={pages}
        path="/admin/customers"
        params={q ? { q } : {}}
      />
    </>
  );
}
