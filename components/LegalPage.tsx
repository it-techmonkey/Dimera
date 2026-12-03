import Link from "next/link";
import type { ReactNode } from "react";
import { contact } from "@/lib/data";

/** Shared frame for the privacy policy and terms pages. */
export default function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="acct-header">
        <Link href="/" className="acct-mark">
          Dimera<span>.</span>
        </Link>
        <div className="acct-header-actions">
          <Link href="/privacy" className="acct-btn acct-btn-ghost">
            Privacy
          </Link>
          <Link href="/terms" className="acct-btn acct-btn-ghost">
            Terms
          </Link>
        </div>
      </header>
      <main className="acct-main legal">
        <div>
          <p className="acct-eyebrow">Dimera Beauty Salon</p>
          <h1 className="acct-title">{title}</h1>
          <p className="acct-muted">Last updated {updated}</p>
          <p>{intro}</p>
        </div>
        {children}
      </main>
      <footer className="acct-footer">
        <p>
          {contact.address.join(", ")} · {contact.phone}
        </p>
      </footer>
    </>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="acct-h2">{title}</h2>
      {children}
    </section>
  );
}
