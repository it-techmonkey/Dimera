import "server-only";
import type { Roster } from "@/lib/roster";
import {
  serviceName,
  type Booking,
} from "@/lib/bookings";
import { contact, findTreatment, formatPrice } from "@/lib/data";
import { fromMinutes, toMinutes } from "@/lib/availability";
import { shorten } from "@/lib/text";
import { formatShortDate } from "@/lib/time";

export type EmailKind =
  | "received"
  | "confirmed"
  | "declined"
  | "cancelled"
  | "rescheduled"
  | "reminder";

type Row = [label: string, value: string, href?: string];

type Content = {
  subject: string;
  preheader: string;
  heading: string;
  paragraphs: string[];
  rows?: Row[];
  button?: { label: string; url: string };
  links?: { label: string; url: string }[];
  closing?: string;
  /** Shows the salon's address and hours; customer emails only. */
  salonFooter?: boolean;
};

export const siteUrl = () =>
  (process.env.SITE_URL || "https://www.dimerabeauty.com").replace(/\/+$/, "");

const escape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** One line only, so customer text can never add email headers. */
const oneLine = (value: string, max = 120) =>
  shorten(value.replace(/\s+/g, " ").trim(), max);

const firstName = (b: Booking) => b.name.trim().split(/\s+/)[0] || "there";

const longDate = formatShortDate;

function bookingRows(
  b: Booking,
  audience: "customer" | "salon",
  roster: Roster,
): Row[] {
  const price = findTreatment(b.service)?.price;
  const service = price
    ? `${serviceName(b.service)} (${formatPrice(price)})`
    : serviceName(b.service);
  return [
    ["Treatment", service],
    ["Date", longDate(b.appointment_date)],
    ["Time", `${b.appointment_time} (Dubai time)`],
    audience === "customer"
      ? ["Your team member", roster.customerName(b.stylist)]
      : [
          "Assigned to",
          roster.isAssigned(b.stylist)
            ? `${roster.name(b.stylist)} (the customer asked for them)`
            : "Nobody yet: the customer has no preference",
        ],
  ];
}

const where = (): Row => [
  "Where",
  `${contact.address.join(", ")}`,
  contact.mapsUrl,
];

/** A calendar entry as long as the treatment. */
export function calendarLink(b: Booking) {
  const stamp = (time: string) =>
    `${b.appointment_date.replaceAll("-", "")}T${time.replace(":", "")}00`;
  // Kept within the day, so a late visit can't end before it starts.
  const end = fromMinutes(
    Math.min(toMinutes(b.appointment_time) + b.duration_min, 24 * 60 - 1),
  );
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Dimera: ${serviceName(b.service)}`,
    dates: `${stamp(b.appointment_time)}/${stamp(end)}`,
    ctz: "Asia/Dubai",
    location: contact.address.join(", "),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const safeUrl = (url: string) =>
  /^(https?:\/\/|tel:|mailto:)/.test(url) ? url : "#";

function render(c: Content) {
  const rows = c.rows ?? [];
  const links = c.links ?? [];

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:0;background:#f7f4ee;color:#29231e;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(c.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #d7cabb">
<tr><td style="padding:28px 32px 0;font-family:Georgia,'Times New Roman',serif;font-size:30px;letter-spacing:1px">Dimera</td></tr>
<tr><td style="padding:12px 32px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3">${escape(c.heading)}</td></tr>
${c.paragraphs.map((p) => `<tr><td style="padding:14px 32px 0">${escape(p)}</td></tr>`).join("\n")}
${
  rows.length
    ? `<tr><td style="padding:18px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e0d8cc">${rows
        .map(
          ([label, value, href]) =>
            `<tr><td style="padding:10px 12px 10px 0;border-bottom:1px solid #e0d8cc;width:105px;vertical-align:top;color:#5d554c;font-size:14px">${escape(label)}</td><td style="padding:10px 0;border-bottom:1px solid #e0d8cc;vertical-align:top;white-space:pre-wrap">${
              href
                ? `<a href="${escape(safeUrl(href))}" style="color:#29231e">${escape(value)}</a>`
                : escape(value)
            }</td></tr>`,
        )
        .join("")}</table></td></tr>`
    : ""
}
${
  c.button
    ? `<tr><td style="padding:24px 32px 0"><a href="${escape(safeUrl(c.button.url))}" style="display:inline-block;background:#29231e;color:#ffffff;text-decoration:none;padding:13px 22px;font-size:15px">${escape(c.button.label)}</a></td></tr>`
    : ""
}
${
  links.length
    ? `<tr><td style="padding:18px 32px 0;font-size:14px">${links
        .map(
          (l) =>
            `<a href="${escape(safeUrl(l.url))}" style="color:#84684c;margin-right:18px">${escape(l.label)}</a>`,
        )
        .join("")}</td></tr>`
    : ""
}
${c.closing ? `<tr><td style="padding:18px 32px 0">${escape(c.closing)}</td></tr>` : ""}
<tr><td style="padding:28px 32px 28px;font-size:13px;color:#5d554c">${
    c.salonFooter
      ? `Dimera Beauty Salon<br>${contact.address.map(escape).join("<br>")}<br>${escape(contact.hours.join(" · "))}<br>${escape(contact.phone)}`
      : "Dimera booking alert"
  }</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    "DIMERA",
    "",
    c.heading,
    "",
    ...c.paragraphs.flatMap((p) => [p, ""]),
    ...rows.map(([label, value, href]) => `${label}: ${value}${href?.startsWith("http") ? ` (${href})` : ""}`),
    ...(rows.length ? [""] : []),
    ...(c.button ? [`${c.button.label}: ${c.button.url}`, ""] : []),
    ...links.map((l) => `${l.label}: ${l.url}`),
    ...(links.length ? [""] : []),
    ...(c.closing ? [c.closing, ""] : []),
    ...(c.salonFooter
      ? ["Dimera Beauty Salon", ...contact.address, contact.hours.join(" · "), contact.phone]
      : []),
  ].join("\n");

  return { subject: oneLine(c.subject, 150), html, text };
}

/** The email to the salon when a customer asks for an appointment. */
export function salonAlertEmail(b: Booking, roster: Roster) {
  const phone = b.phone.replace(/[^\d+]/g, "");
  const rows: Row[] = [
    ["Customer", b.name],
    ["Phone", b.phone, `tel:${phone}`],
    ["Email", b.email ?? "Not given", b.email ? `mailto:${encodeURIComponent(b.email).replace("%40", "@")}` : undefined],
    ...bookingRows(b, "salon", roster),
    ["Their notes", b.notes || "None"],
  ];
  return render({
    subject: `New booking request: ${oneLine(b.name, 40)}, ${serviceName(b.service)}, ${longDate(b.appointment_date)} ${b.appointment_time}`,
    preheader: `${oneLine(b.name, 40)} asked for ${serviceName(b.service)} on ${longDate(b.appointment_date)}.`,
    heading: "New booking request",
    paragraphs: [
      `${b.name} has asked for an appointment. It stays pending until you confirm or decline it.`,
      ...(roster.isAssigned(b.stylist)
        ? []
        : ["Open the dashboard to choose which team member will do it, then confirm."]),
    ],
    rows,
    button: {
      label: roster.isAssigned(b.stylist) ? "Review in the dashboard" : "Assign and review",
      url: `${siteUrl()}/admin/bookings/${b.id}`,
    },
    closing: "Replying to this email writes to the customer.",
  });
}

/** Sent from Settings to check that an address gets the booking alerts. */
export function testAlertEmail() {
  return render({
    subject: "Test email: Dimera booking alerts",
    preheader: "This address is on the list for new booking emails.",
    heading: "Booking emails are working",
    paragraphs: [
      "This is a test from the Dimera dashboard. This address will get an email each time a customer books on the website.",
    ],
    button: { label: "Open the dashboard", url: `${siteUrl()}/admin` },
  });
}

export function customerEmail(
  b: Booking,
  kind: EmailKind,
  roster: Roster,
  today?: string,
) {
  const hello = `Hello ${firstName(b)},`;
  const rows = [...bookingRows(b, "customer", roster), where()];
  const directions = { label: "Get directions", url: contact.mapsUrl };
  const calendar = { label: "Add to Google Calendar", url: calendarLink(b) };
  const visit = `${serviceName(b.service)}${roster.isAssigned(b.stylist) ? ` with ${roster.name(b.stylist)}` : ""} on ${longDate(b.appointment_date)} at ${b.appointment_time}`;

  switch (kind) {
    case "received":
      return render({
        subject: "We've received your request: Dimera",
        preheader: "Your request is with our team and is not confirmed yet.",
        heading: "We've received your request",
        paragraphs: [
          `${hello} thank you for choosing Dimera. Your request is below. It is not confirmed yet: our team will review it and email you as soon as it is.`,
        ],
        rows,
        closing: "If anything needs to change, just reply to this email.",
        salonFooter: true,
      });
    case "confirmed":
      return render({
        subject: "Your Dimera appointment is confirmed",
        preheader: `See you on ${longDate(b.appointment_date)} at ${b.appointment_time}.`,
        heading: "Your appointment is confirmed",
        paragraphs: [`${hello} we look forward to welcoming you.`],
        rows,
        links: [calendar, directions],
        closing:
          "Need to change or cancel? Please reply to this email as early as you can.",
        salonFooter: true,
      });
    case "rescheduled":
      return render({
        subject: "Your Dimera appointment has changed",
        preheader: `Your appointment is now ${longDate(b.appointment_date)} at ${b.appointment_time}.`,
        heading: "Your appointment has changed",
        paragraphs: [
          `${hello} the details of your appointment have been updated. These are your new details:`,
        ],
        rows,
        links: [calendar, directions],
        closing: "If this doesn't suit you, reply to this email and we'll help.",
        salonFooter: true,
      });
    case "declined":
      return render({
        subject: "About your Dimera request",
        preheader: "We couldn't offer the time you asked for.",
        heading: "About your request",
        paragraphs: [
          `${hello} thank you for your request. Unfortunately we can't offer ${visit}. We would love to find another time that suits you: reply to this email, or choose a new time on our website.`,
        ],
        button: { label: "Choose another time", url: siteUrl() },
        salonFooter: true,
      });
    case "cancelled":
      return render({
        subject: "Your Dimera appointment has been cancelled",
        preheader: `${visit} has been cancelled.`,
        heading: "Your appointment has been cancelled",
        paragraphs: [
          `${hello} your appointment for ${visit} has been cancelled. If this is unexpected, or you'd like to book another time, reply to this email or visit our website.`,
        ],
        button: { label: "Book another time", url: siteUrl() },
        salonFooter: true,
      });
    case "reminder": {
      const day = b.appointment_date === today ? "today" : "tomorrow";
      return render({
        subject: `Reminder: your Dimera appointment ${day} at ${b.appointment_time}`,
        preheader: `We look forward to seeing you ${day} at ${b.appointment_time}.`,
        heading: day === "today" ? "See you today" : "See you tomorrow",
        paragraphs: [
          `${hello} a friendly reminder of your appointment ${day}.`,
        ],
        rows,
        links: [directions],
        closing:
          "If you can no longer make it, please let us know by replying to this email.",
        salonFooter: true,
      });
    }
  }
}
