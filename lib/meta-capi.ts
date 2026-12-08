/**
 * Meta Conversions API: the server-side copy of the pixel's conversion events.
 * Each event carries the same event_id as the browser's, so Meta counts it once
 * when both arrive, and still counts it when an ad blocker stops the browser's.
 *
 * Server-only (uses node:crypto and the access token).
 */
import { createHash } from "node:crypto";
import { PIXEL_ID, type StandardEvent } from "@/lib/meta-pixel";

const GRAPH_VERSION = "v26.0";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Where the visitor came from: what Meta matches people on, besides what they typed. */
export type VisitorContext = {
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  /** The page the event happened on. */
  url?: string;
};

export function visitorContext(request: Request, url?: string): VisitorContext {
  const h = request.headers;
  const cookies = Object.fromEntries(
    (h.get("cookie") ?? "")
      .split(/;\s*/)
      .filter(Boolean)
      .map((c) => {
        const i = c.indexOf("=");
        const value = c.slice(i + 1);
        try {
          return [c.slice(0, i), decodeURIComponent(value)];
        } catch {
          return [c.slice(0, i), value];
        }
      }),
  );
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || undefined,
    userAgent: h.get("user-agent") || undefined,
    fbp: cookies._fbp || undefined,
    fbc: cookies._fbc || undefined,
    url: url ?? h.get("referer") ?? undefined,
  };
}

/** Digits with the country code, as Meta wants: "050 123 4567" → "971501234567". */
function normalizePhone(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `971${digits.slice(1)}`; // UAE local number
  return digits;
}

const normalizeName = (name: string) =>
  name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export type MetaServerEvent = {
  name: StandardEvent;
  /** Must match the eventID the browser sent for the same event. */
  id: string;
  visitor: VisitorContext;
  person?: { email?: string; phone?: string; name?: string; externalId?: string };
  data?: Record<string, unknown>;
};

/**
 * Sends one event. Never throws: tracking must not break a booking or a sign-in.
 * Skipped without a token, and in development unless META_TEST_EVENT_CODE is set
 * (so local testing doesn't count as real conversions).
 */
export async function sendMetaEvent(event: MetaServerEvent) {
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  const testCode = process.env.META_TEST_EVENT_CODE?.trim();
  if (!token) return;
  if (process.env.NODE_ENV !== "production" && !testCode) return;

  const { person = {}, visitor } = event;
  const nameParts = (person.name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = nameParts.length ? normalizeName(nameParts[0]) : "";
  const last = nameParts.length > 1 ? normalizeName(nameParts[nameParts.length - 1]) : "";
  const email = person.email?.trim().toLowerCase();
  const phone = person.phone ? normalizePhone(person.phone) : "";

  const user_data = {
    ...(email && { em: [sha256(email)] }),
    ...(phone && { ph: [sha256(phone)] }),
    ...(first && { fn: [sha256(first)] }),
    ...(last && { ln: [sha256(last)] }),
    ...(person.externalId && { external_id: [sha256(person.externalId)] }),
    ...(visitor.ip && { client_ip_address: visitor.ip }),
    ...(visitor.userAgent && { client_user_agent: visitor.userAgent }),
    ...(visitor.fbp && { fbp: visitor.fbp }),
    ...(visitor.fbc && { fbc: visitor.fbc }),
  };

  try {
    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${PIXEL_ID}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [
          {
            event_name: event.name,
            event_time: Math.floor(Date.now() / 1000),
            event_id: event.id,
            action_source: "website",
            ...(visitor.url && { event_source_url: visitor.url }),
            user_data,
            ...(event.data && { custom_data: event.data }),
          },
        ],
        ...(testCode && { test_event_code: testCode }),
        access_token: token,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error(
        `[meta] ${event.name} not accepted (${response.status}):`,
        (await response.text().catch(() => "")).slice(0, 500),
      );
    }
  } catch (error) {
    console.error(`[meta] ${event.name} could not be sent`, error);
  }
}
