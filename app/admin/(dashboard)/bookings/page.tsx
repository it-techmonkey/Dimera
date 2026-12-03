import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import AutoRefresh from "@/components/admin/AutoRefresh";
import { BookingsTable, Pager } from "@/components/admin/ui";
import {
  listBookings,
  parseFilters,
  type SearchParams,
} from "@/lib/admin/bookings";
import { statuses, statusLabels } from "@/lib/bookings";
import { getRoster } from "@/lib/staff";

export const metadata: Metadata = { title: "Bookings" };

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);
  const { rows, count, page, pages } = await listBookings(filters);
  const roster = await getRoster();

  const { q, status, stylist, from, to } = filters;
  const params = Object.fromEntries(
    Object.entries({ q, status, stylist, from, to }).filter(([, v]) => v),
  );
  const query = new URLSearchParams(params).toString();

  return (
    <>
      <AutoRefresh />
      <div className="adm-row">
        <h1 className="adm-title">Bookings</h1>
        {/* A plain link: this downloads a file rather than opening a page. */}
        <a
          href={`/admin/bookings-export${query && `?${query}`}`}
          className="adm-btn"
          download
        >
          Export CSV
        </a>
      </div>

      {/* The key resets the fields when a link changes the filters. */}
      <Form key={query} action="/admin/bookings" className="adm-card adm-filters">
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
        <label className="adm-field">
          <span>Status</span>
          <select name="status" defaultValue={status}>
            <option value="">All</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {statusLabels[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="adm-field">
          <span>Assigned to</span>
          <select name="stylist" defaultValue={stylist}>
            <option value="">Everyone</option>
            {roster.choices(true).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="adm-field">
          <span>From</span>
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="adm-field">
          <span>To</span>
          <input type="date" name="to" defaultValue={to} />
        </label>
        <div className="adm-actions">
          <button type="submit" className="adm-btn adm-btn-primary">
            Apply
          </button>
          {query && (
            <Link href="/admin/bookings" className="adm-btn">
              Clear
            </Link>
          )}
        </div>
      </Form>

      <p className="adm-muted">
        {count} {count === 1 ? "booking" : "bookings"}
      </p>
      {rows.length > 0 ? (
        <BookingsTable rows={rows} roster={roster} />
      ) : (
        <p className="adm-empty">No bookings match.</p>
      )}
      <Pager page={page} pages={pages} path="/admin/bookings" params={params} />
    </>
  );
}
