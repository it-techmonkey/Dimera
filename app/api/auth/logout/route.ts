import { NextResponse, type NextRequest } from "next/server";
import { endSession } from "@/lib/customer/auth";

/** Signs the customer out. A form POST, so a link on another site can't do it. */
export async function POST(request: NextRequest) {
  await endSession();
  // 303 turns the POST into a GET of the home page.
  return NextResponse.redirect(new URL("/", request.nextUrl.origin), 303);
}
