import { NextResponse, type NextRequest } from "next/server";
import {
  clearAttempt,
  googleConfig,
  readAttempt,
  startSession,
} from "@/lib/customer/auth";
import { upsertCustomer } from "@/lib/customer/data";
import { checkClaims, readIdToken } from "@/lib/customer/google";

/** Where Google sends the visitor back. Signs them in, or says why not. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const back = (error: string) =>
    NextResponse.redirect(new URL(`/account/signin?error=${error}`, origin));

  const config = googleConfig();
  if (!config) return back("not_configured");

  const attempt = await readAttempt();
  // Every attempt is used once, whatever happens next.
  await clearAttempt();

  // The visitor pressed Cancel (or Google refused).
  if (searchParams.get("error")) return back("cancelled");

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!attempt || !code || !state || state !== attempt.state) return back("expired");

  try {
    const response = await fetch(config.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
        code_verifier: attempt.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("[auth] Google refused the sign-in code:", response.status);
      return back("failed");
    }
    const claims = readIdToken((await response.json()).id_token);
    const checked = claims
      ? checkClaims(claims, { clientId: config.clientId, nonce: attempt.nonce })
      : ({ ok: false, reason: "unreadable token" } as const);
    if (!checked.ok) {
      console.error("[auth] sign-in rejected:", checked.reason);
      return back(checked.reason === "email not verified" ? "unverified" : "failed");
    }

    await startSession(await upsertCustomer(checked.profile));
    return NextResponse.redirect(new URL(attempt.next, origin));
  } catch (error) {
    console.error("[auth] sign-in failed", error);
    return back("failed");
  }
}
