"use client";

import { useCallback, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import Preloader from "./Preloader";
import CursorGlow from "./CursorGlow";
import Header from "./Header";
import Hero from "./Hero";
import Collection from "./Collection";
import About from "./About";
import Experience from "./Experience";
import Footer from "./Footer";
import MobileBar from "./MobileBar";
import WhatsAppFloat from "./WhatsAppFloat";
import BookingDrawer from "./BookingDrawer";
import { menuItems } from "@/lib/data";
import { serviceParams, track } from "@/lib/meta-pixel";

export default function Site() {
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<string | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [passedHero, setPassedHero] = useState(false);
  const onPassedChange = useCallback((passed: boolean) => setPassedHero(passed), []);

  const reserve = (serviceId: string | null = null) => {
    track("InitiateCheckout", serviceId ? serviceParams(serviceId) : undefined);
    setPreset(serviceId);
    setOpenCount((count) => count + 1);
    setOpen(true);
  };

  // Links such as "Book again" arrive as /?service=<id>, or /?reserve=1.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const service = params.get("service");
    if (!service && params.get("reserve") !== "1") return;
    window.history.replaceState(null, "", window.location.pathname);
    // After the page has settled, so the form opens on top of it.
    // (Not cleared on cleanup: development runs effects twice, and the second
    // run no longer sees the address.)
    setTimeout(
      () => reserve(menuItems.some((m) => m.id === service) ? service : null),
      400,
    );
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <a href="#collection" className="skip-link">Skip the entrance and browse treatments</a>
      <Preloader />
      <CursorGlow />
      <Header onReserve={() => reserve()} passedHero={passedHero} />
      <main id="main">
        <Hero onPassedChange={onPassedChange} onBook={() => reserve()} />
        <Collection onBook={(id) => reserve(id)} />
        <About onReserve={() => reserve()} />
        <Experience />
      </main>
      <Footer />
      <MobileBar passedHero={passedHero} bookingOpen={open} onReserve={() => reserve()} />
      <WhatsAppFloat passedHero={passedHero} bookingOpen={open} />
      <BookingDrawer open={open} onClose={() => setOpen(false)} presetService={preset} openCount={openCount} />
    </MotionConfig>
  );
}
