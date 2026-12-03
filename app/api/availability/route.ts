import { NextResponse } from "next/server";
import { bookingWindowDays, runsPastClosing } from "@/lib/availability";
import { menuItems, serviceDuration, timeSlots } from "@/lib/data";
import { freeArtisansByTime } from "@/lib/slots";
import { getRoster } from "@/lib/staff";
import { addDays, isPastSlot, isRealDate, salonToday } from "@/lib/time";

/** Which times, and which artisans, are free for a treatment on a day. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const date = params.get("date") ?? "";
  const service = params.get("service") ?? "";

  const today = salonToday();
  if (
    !isRealDate(date) ||
    date < today ||
    date > addDays(today, bookingWindowDays) ||
    !menuItems.some((s) => s.id === service)
  )
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    const minutes = serviceDuration(service);
    // Read once, so the times and the team shown with them always agree.
    const roster = await getRoster();
    const slots = await freeArtisansByTime(
      date,
      minutes,
      timeSlots,
      (time) => isPastSlot(date, time) || runsPastClosing(time, minutes),
      roster.artisanIds,
    );
    return NextResponse.json(
      { slots, team: roster.team.map((s) => ({ id: s.id, name: s.name })) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[availability] failed", error);
    return NextResponse.json({ error: "Unavailable." }, { status: 500 });
  }
}
