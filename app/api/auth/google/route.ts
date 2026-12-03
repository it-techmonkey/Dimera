import { NextResponse, type NextRequest } from "next/server";
import {
  googleConfig,
  randomToken,
  safeNext,
  sha256url,
  startAttempt,
} from "@/lib/customer/auth";

/** Sends the visitor to Google to sign in. */
export async function GET(request: NextRequest) {
  const config = googleConfig();
  const { origin, searchParams } = request.nextUrl;
  if (!config)
    return NextResponse.redirect(new URL("/account/signin?error=not_configured", origin));

  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken(32);
  const next = safeNext(searchParams.get("next"));
  await startAttempt({ state, nonce, verifier, next });

  const url = new URL(config.authUrl);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: sha256url(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return NextResponse.redirect(url);
}
