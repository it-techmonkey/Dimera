"use client";

import { contact } from "@/lib/data";

export default function MobileBar({ passedHero, bookingOpen, onReserve }: { passedHero: boolean; bookingOpen: boolean; onReserve: () => void }) {
  if (!passedHero || bookingOpen) return null;
  return <div className="mobile-bar mobile-bar-active"><button type="button" onClick={onReserve}>Book now <span aria-hidden="true">↗</span></button><a href={contact.whatsappHref} target="_blank" rel="noreferrer" aria-label="Chat with us on WhatsApp">WhatsApp</a><a href="#visit">Find us <span aria-hidden="true">↗</span></a></div>;
}
