import "server-only";
import { cleanText } from "@/lib/text";

export type GoogleProfile = {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
};

/** Reads the claims in an id_token. Its signature is not checked here: it came
 * straight from Google's token endpoint over TLS, which is how the OpenID
 * Connect spec says a server may trust it. */
export function readIdToken(token: unknown): Record<string, unknown> | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return claims && typeof claims === "object" ? claims : null;
  } catch {
    return null;
  }
}

/** Accepts the claims only if they are Google's, for us, current, and for a verified email. */
export function checkClaims(
  claims: Record<string, unknown>,
  expected: { clientId: string; nonce: string },
): { ok: true; profile: GoogleProfile } | { ok: false; reason: string } {
  const { iss, aud, exp, nonce, sub, email, email_verified, name, picture } = claims;
  if (iss !== "https://accounts.google.com" && iss !== "accounts.google.com")
    return { ok: false, reason: "wrong issuer" };
  if (aud !== expected.clientId) return { ok: false, reason: "wrong audience" };
  if (typeof exp !== "number" || exp * 1000 < Date.now()) return { ok: false, reason: "expired" };
  if (typeof nonce !== "string" || nonce !== expected.nonce) return { ok: false, reason: "wrong nonce" };
  if (typeof sub !== "string" || !sub || sub.length > 100) return { ok: false, reason: "no subject" };
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return { ok: false, reason: "no email" };
  // Google may send this as a boolean or as the text "true".
  if (email_verified !== true && email_verified !== "true")
    return { ok: false, reason: "email not verified" };
  return {
    ok: true,
    profile: {
      sub,
      email: email.toLowerCase(),
      name: typeof name === "string" ? cleanText(name).slice(0, 100) || null : null,
      picture: typeof picture === "string" && /^https:\/\//.test(picture) && picture.length < 500 ? picture : null,
    },
  };
}
