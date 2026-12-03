import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LegalSection } from "@/components/LegalPage";
import { contact } from "@/lib/data";

export const metadata: Metadata = {
  title: "Terms of Service · Dimera",
  description: "The terms for booking and visiting Dimera Beauty Salon and using its website.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="3 December 2026"
      intro="These terms apply when you use the Dimera website, request an appointment or visit Dimera Beauty Salon in Jumeirah Village Circle, Dubai. By requesting an appointment or signing in you agree to them."
    >
      <LegalSection title="Booking an appointment">
        <ul>
          <li>
            An online booking is a <strong>request</strong>. It is only confirmed when you receive
            our confirmation email or we confirm it by phone.
          </li>
          <li>
            We may decline or suggest another time, for example if the team is unavailable. If we
            decline, you will not be charged.
          </li>
          <li>
            Please give correct contact details so we can reach you about your appointment.
          </li>
          <li>
            If you pick “first available team member”, we will assign someone suitable and tell you
            who in your confirmation.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Changes, cancellations and late arrival">
        <ul>
          <li>
            To change or cancel, please call us on{" "}
            <a href={contact.phoneHref} className="acct-link">
              {contact.phone}
            </a>{" "}
            as early as you can, so another client can take the time.
          </li>
          <li>
            If you arrive late we will do our best to complete your treatment, but we may need to
            shorten it or rebook so we do not delay the next client.
          </li>
          <li>
            Appointments missed without notice may be recorded as a missed visit and may affect
            future bookings.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Prices and payment">
        <p>
          Prices shown on the website are in UAE dirhams (AED) and may change. The amount you pay is
          the one agreed in the salon on the day, for example if you choose extra services or your
          treatment needs more time than the standard one. Payment is made in the salon.
        </p>
      </LegalSection>

      <LegalSection title="Your account and loyalty card">
        <ul>
          <li>You can sign in with Google to see your appointments and your loyalty card.</li>
          <li>Keep your Google account secure; you are responsible for activity in your account.</li>
          <li>
            The loyalty card has 10 stamps. Each completed visit earns one stamp. Rewards are 15%
            off on your 3rd visit, 30% off on your 6th visit and a free service on your 10th visit,
            after which a new card starts.
          </li>
          <li>
            A visit counts once it has been completed in the salon. Rewards are applied by our team
            when you pay for that visit. They have no cash value, cannot be transferred and cannot be
            combined with other offers unless we say so.
          </li>
          <li>
            We may change or end the loyalty programme, and we may correct or withdraw stamps given
            by mistake or through misuse.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Health and treatments">
        <p>
          Please tell your team member about allergies, skin conditions, pregnancy or anything that
          may affect your treatment. We may refuse or adjust a treatment if we believe it is not
          safe for you.
        </p>
      </LegalSection>

      <LegalSection title="Using the website">
        <p>
          Please use the website only to book and manage your own appointments. Do not try to
          disrupt it, access other people’s information or submit false bookings. We may block
          access if this happens. We do our best to keep the website available and accurate, but we
          cannot promise it will always be free of errors or interruptions.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          Nothing in these terms limits any right you have under UAE law that cannot be limited. Subject to
          that, we are not responsible for losses we could not reasonably have foreseen, or for
          problems caused by circumstances outside our control.
        </p>
      </LegalSection>

      <LegalSection title="Law and contact">
        <p>
          These terms are governed by the laws of the United Arab Emirates as applied in the Emirate
          of Dubai, and the Dubai courts have jurisdiction. We may update these terms and will change the
          date above when we do. See also our{" "}
          <Link href="/privacy" className="acct-link">
            Privacy Policy
          </Link>
          . Questions: {contact.address.join(", ")} · {contact.phone}.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
