"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { PIXEL_ID, SIGNUP_COOKIE, isTrackedPath, track } from "@/lib/meta-pixel";

/** What a tapped link means to Meta, or null for an ordinary link. */
function linkEvent(href: string) {
  if (href.startsWith("tel:")) return ["Contact", { content_name: "Phone" }] as const;
  if (href.startsWith("mailto:")) return ["Contact", { content_name: "Email" }] as const;
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href))
    return ["Contact", { content_name: "WhatsApp" }] as const;
  if (/^https?:\/\/(www\.)?instagram\.com\//.test(href))
    return ["Contact", { content_name: "Instagram" }] as const;
  if (/^https?:\/\/(www\.)?google\.[a-z.]+\/maps|^https?:\/\/maps\.(google|apple)\./.test(href))
    return ["FindLocation", { content_name: "Directions" }] as const;
  return null;
}

/**
 * Meta Pixel. Skipped on /admin so staff visits aren't counted; public pages
 * and customer /account pages are tracked. Never loads on localhost, so local
 * development and testing can't add events to the live pixel.
 *
 * Events sent from here: PageView (first load, then every client-side page
 * change), Contact (phone, email, WhatsApp, Instagram links), FindLocation
 * (directions link) and CompleteRegistration (a new Google account). The
 * booking events are sent by Site and BookingDrawer.
 */
export default function MetaPixel() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  // The pixel's own snippet sends the first PageView; later page changes
  // within the app don't reload it, so they are sent here.
  useEffect(() => {
    if (lastPath.current !== null && lastPath.current !== pathname) {
      track("PageView");
    }
    lastPath.current = pathname;
  }, [pathname]);

  // A Google sign-up just finished: the callback left a one-time cookie.
  useEffect(() => {
    const prefix = `${SIGNUP_COOKIE}=`;
    const cookie = document.cookie.split("; ").find((c) => c.startsWith(prefix));
    if (!cookie) return;
    document.cookie = `${SIGNUP_COOKIE}=; Max-Age=0; Path=/`;
    // Its value is the event ID the server used for the same sign-up.
    const eventId = decodeURIComponent(cookie.slice(prefix.length)) || undefined;
    // The pixel may still be loading; give it a moment.
    const timer = setTimeout(
      () =>
        track(
          "CompleteRegistration",
          { content_name: "Google account", status: true },
          eventId,
        ),
      1500,
    );
    return () => clearTimeout(timer);
  }, []);

  // Contact and directions links, on every page, without wiring each one.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      const href = link?.getAttribute("href");
      const event = href ? linkEvent(href) : null;
      if (event) track(event[0], event[1]);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  if (!isTrackedPath(pathname ?? "")) return null;

  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`if(!/^(localhost|127\.|\[::1\])/.test(location.hostname)){!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${PIXEL_ID}');
fbq('track', 'PageView');}`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  );
}
