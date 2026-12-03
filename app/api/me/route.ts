import { NextResponse } from "next/server";
import { getCustomer } from "@/lib/customer/auth";

/** Who is signed in, so the booking form can fill in their details. */
export async function GET() {
  const c = await getCustomer();
  return NextResponse.json(
    c
      ? { signedIn: true, name: c.name ?? "", email: c.email, phone: c.phone ?? "" }
      : { signedIn: false },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
