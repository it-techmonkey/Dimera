"use client";

import { contact } from "@/lib/data";
import { WhatsApp } from "./icons";

/** A quiet desktop shortcut to WhatsApp. Phones have the bottom bar instead. */
export default function WhatsAppFloat({ passedHero, bookingOpen }: { passedHero: boolean; bookingOpen: boolean }) {
  if (!passedHero || bookingOpen) return null;
  return (
    <a
      className="whatsapp-float"
      href={contact.whatsappHref}
      target="_blank"
      rel="noreferrer"
      aria-label={`Chat with us on WhatsApp, ${contact.whatsapp}`}
    >
      <WhatsApp size={20} />
      <span>WhatsApp</span>
    </a>
  );
}
