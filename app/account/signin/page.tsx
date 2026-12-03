import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCustomer, googleConfig, safeNext } from "@/lib/customer/auth";

export const metadata: Metadata = { title: "Sign in" };

const messages: Record<string, string> = {
  cancelled: "Sign-in was cancelled. You can try again whenever you like.",
  expired: "That sign-in took too long or was interrupted. Please try again.",
  failed: "We couldn’t sign you in with Google. Please try again.",
  unverified: "Your Google email isn’t verified, so we can’t use it. Please verify it with Google and try again.",
  not_configured: "Sign-in isn’t available right now. Please try again later, or contact the salon.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (await getCustomer()) redirect("/account");
  const params = await searchParams;
  const error = typeof params.error === "string" ? messages[params.error] : undefined;
  const next = safeNext(typeof params.next === "string" ? params.next : "/account");
  const available = googleConfig() !== null;

  return (
    <main className="acct-center">
      <Link href="/" className="acct-mark">
        Dimera<span>.</span>
      </Link>
      <div className="acct-panel">
        <p className="acct-eyebrow">Your account</p>
        <h1 className="acct-title">Sign in</h1>
        <p className="acct-lead">
          See your appointments, past visits and your loyalty card in one place.
          No password to remember.
        </p>
        {error && (
          <p role="alert" className="acct-error">
            {error}
          </p>
        )}
        {available ? (
          <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="acct-google">
            <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
              <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Continue with Google
          </a>
        ) : (
          <p className="acct-muted">Sign-in isn&rsquo;t available yet.</p>
        )}
        <p className="acct-fine">
          We use your name and email from Google to find your bookings. We never
          post anything or see your Google password. By continuing you agree to our{" "}
          <Link href="/terms" className="acct-link">Terms</Link> and{" "}
          <Link href="/privacy" className="acct-link">Privacy Policy</Link>.
        </p>
      </div>
      <Link href="/" className="acct-back">
        Back to the website
      </Link>
    </main>
  );
}
