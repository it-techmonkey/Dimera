import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection } from "@/components/LegalPage";
import { contact } from "@/lib/data";

export const metadata: Metadata = {
  title: "Privacy Policy · Dimera",
  description: "How Dimera Beauty Salon collects, uses and protects your personal information.",
  alternates: { canonical: "/privacy" },
};

const email = "dimerabeauty2026@gmail.com";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="3 December 2026"
      intro="Dimera Beauty Salon (“Dimera”, “we”, “us”) is a ladies’ beauty salon in Jumeirah Village Circle, Dubai. This policy explains what personal information we collect when you use our website, request an appointment or sign in to your account, what we do with it, and the choices you have."
    >
      <LegalSection title="What we collect">
        <p>When you request an appointment we collect:</p>
        <ul>
          <li>your name, email address and phone number;</li>
          <li>the treatment, date, time and team member you ask for;</li>
          <li>any note you choose to add.</li>
        </ul>
        <p>
          If you sign in with Google we receive your name, email address and profile picture from
          your Google account. We never see your Google password and we never post anything to
          your Google account.
        </p>
        <p>
          When a visit is completed our team records that it took place and, if you paid in the
          salon, the amount and how it was paid. This is used for our accounts and your loyalty card.
        </p>
      </LegalSection>

      <LegalSection title="How we use it">
        <ul>
          <li>to arrange, confirm and remind you of your appointments;</li>
          <li>to email you about your booking (a confirmation, any change, and a reminder);</li>
          <li>to show your upcoming and past visits and your loyalty card in your account;</li>
          <li>to run the salon: scheduling our team, payments and bookkeeping;</li>
          <li>to protect the website from misuse.</li>
        </ul>
        <p>We do not sell your information, and we do not send marketing emails.</p>
      </LegalSection>

      <LegalSection title="Who handles it for us">
        <p>We use trusted services to run the website. They process your information only on our behalf:</p>
        <ul>
          <li>Vercel: hosting the website;</li>
          <li>Neon: the database where bookings and accounts are stored;</li>
          <li>Resend: sending booking emails;</li>
          <li>Google: optional sign-in.</li>
        </ul>
        <p>
          These providers may store information on servers outside the United Arab Emirates. We
          share information with authorities only where the law requires it.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use only the cookies the website needs to work: one keeps you signed in to your
          account, and a short-lived one protects the Google sign-in step. We do not use advertising
          or tracking cookies. Signing out removes the account cookie.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep booking records and your account for as long as you are a client and for as long
          afterwards as we need them for our accounts and legal obligations. You can ask us to
          delete your account at any time.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You may ask to see the information we hold about you, correct it, or have your account and
          bookings deleted, subject to records we must legally keep. Contact us on{" "}
          <a href={contact.phoneHref} className="acct-link">
            {contact.phone}
          </a>{" "}
          or at{" "}
          <a href={`mailto:${email}`} className="acct-link">
            {email}
          </a>
          . You can also remove Dimera’s access in your Google account settings.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Connections to the website are encrypted, sign-in sessions are protected, and only our
          team can see booking details. No system is perfectly secure, so please tell us at once if
          you think your account has been misused.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          We may update this policy and will change the date above when we do. Questions? Visit us
          at {contact.address.join(", ")}, call {contact.phone}, or email {email}. Our{" "}
          <Link href="/terms" className="acct-link">
            Terms of Service
          </Link>{" "}
          explain how bookings work.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
