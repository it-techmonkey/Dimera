import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getSql } from "@/lib/db";

export const SESSION_COOKIE = "dimera_customer";
export const OAUTH_COOKIE = "dimera_oauth";
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const OAUTH_SECONDS = 10 * 60;

export type Customer = {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  phone: string | null;
};

const secret = () => {
  const value = process.env.SESSION_SECRET ?? "";
  return value.length >= 32 ? value : null;
};

/** Google sign-in is switched on only when it has been set up. */
export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !secret()) return null;
  return {
    clientId,
    clientSecret,
    // Overridable so the flow can be tested without Google.
    authUrl: process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
  };
}

const sign = (value: string) =>
  createHmac("sha256", secret() ?? "").update(value).digest("base64url");

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const randomToken = (bytes = 24) => randomBytes(bytes).toString("base64url");
export const sha256url = (value: string) => createHash("sha256").update(value).digest("base64url");

/** Only our own account pages (or the home page) may be returned to after sign-in. */
export function safeNext(value: unknown) {
  return typeof value === "string" &&
    value.length < 200 &&
    /^\/(account(\/[\w-]*)*)?(\?[\w\-=&%.]*)?$/.test(value)
    ? value
    : "/account";
}

const cookieOptions = (maxAge: number, path: string) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path,
  maxAge,
});

// ---------- the short-lived cookie that carries the sign-in attempt ----------

export type OAuthAttempt = { state: string; nonce: string; verifier: string; next: string; exp: number };

export async function startAttempt(a: Omit<OAuthAttempt, "exp">) {
  const payload = Buffer.from(JSON.stringify({ ...a, exp: Date.now() + OAUTH_SECONDS * 1000 })).toString("base64url");
  (await cookies()).set(OAUTH_COOKIE, `${payload}.${sign(`oauth:${payload}`)}`, cookieOptions(OAUTH_SECONDS, "/api/auth"));
}

export async function readAttempt(): Promise<OAuthAttempt | null> {
  const raw = (await cookies()).get(OAUTH_COOKIE)?.value;
  if (!raw || !secret()) return null;
  const [payload, signature] = raw.split(".");
  if (!payload || !signature || !same(signature, sign(`oauth:${payload}`))) return null;
  try {
    const a = JSON.parse(Buffer.from(payload, "base64url").toString()) as OAuthAttempt;
    return a.exp > Date.now() ? a : null;
  } catch {
    return null;
  }
}

export async function clearAttempt() {
  (await cookies()).delete({ name: OAUTH_COOKIE, path: "/api/auth" });
}

// ---------- the signed-in session ----------

export async function startSession(customerId: string) {
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  const value = `${customerId}.${expires}`;
  (await cookies()).set(SESSION_COOKIE, `${value}.${sign(`customer:${value}`)}`, cookieOptions(SESSION_SECONDS, "/"));
}

export async function endSession() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/" });
}

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The signed-in customer, or null. Checks the signature and that the account still exists. */
export const getCustomer = cache(async (): Promise<Customer | null> => {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw || !secret()) return null;
  const [id, expires, signature] = raw.split(".");
  if (!id || !uuid.test(id) || !/^\d+$/.test(expires ?? "") || !signature) return null;
  if (!same(signature, sign(`customer:${id}.${expires}`)) || Number(expires) < Date.now()) return null;
  try {
    const [row] = await getSql()`
      SELECT id, email, name, picture, phone FROM customers WHERE id = ${id}::uuid`;
    return (row as Customer | undefined) ?? null;
  } catch (error) {
    console.error("[customer] could not read the account", error);
    return null;
  }
});
