/** A bookable line on the price menu. `price` is live; `comparePrice` is the
 * post-launch price, shown struck through until it replaces `price`. */
export type MenuItem = {
  id: string;
  name: string;
  price: string;
  comparePrice?: string;
};

export type MenuGroup = {
  id: string;
  title: string;
  items: MenuItem[];
};

export const priceMenu: MenuGroup[] = [
  {
    id: "nails",
    title: "Nails",
    items: [
      { id: "manicure-no-polish", name: "Classic Manicure (No Polish)", price: "60" },
      { id: "pedicure-basic", name: "Classic Pedicure (No Polish)", price: "100" },
      { id: "manicure-gelish", name: "Manicure + Gelish", price: "120" },
      { id: "pedicure-gelish", name: "Pedicure + Gelish", price: "140" },
      { id: "pedicure-gelish-french", name: "Pedicure + Gelish French Design", price: "160" },
      { id: "manicure-polish", name: "Manicure (With Normal Polish)", price: "85" },
      { id: "pedicure-polish", name: "Pedicure (With Normal Polish)", price: "120" },
      { id: "polish-change", name: "Normal Polish Change", price: "20" },
      { id: "manicure-pedicure", name: "Manicure + Pedicure (No Polish)", price: "140" },
      { id: "manicure-pedicure-polish", name: "Manicure + Pedicure (Normal Polish)", price: "180" },
      { id: "manicure-pedicure-gelish", name: "Manicure + Pedicure (Gelish)", price: "250" },
      { id: "manicure-pedicure-french", name: "Manicure + Pedicure + French Gelish", price: "250" },
      { id: "gelish-change", name: "Gelish Polish Change", price: "70" },
      { id: "gelish-removal", name: "Gelish Removal", price: "35" },
      { id: "hard-gel-removal", name: "Hard Gel Removal", price: "45" },
      { id: "nail-chrome", name: "Chrome Design (Add-on)", price: "35" },
      { id: "nail-ombre", name: "Ombre Design (Add-on)", price: "35" },
      { id: "nail-extensions", name: "Nail Extensions (Full Set + Classic Polish)", price: "249" },
      { id: "nail-refill", name: "Nail Refill", price: "199" },
      { id: "manicure-fake-nails", name: "Manicure + Fake Nails (With Normal Polish)", price: "149" },
      { id: "princess-kids", name: "Princess Treatment (Kids – Normal Polish + Manicure)", price: "35" },
      { id: "princess-polish", name: "Princess Treatment (Polish Only)", price: "20" },
      { id: "russian-manicure-polish", name: "Russian Manicure (With Polish)", price: "120" },
      { id: "russian-pedicure-polish", name: "Russian Pedicure (With Polish)", price: "150" },
      { id: "russian-manicure-plain", name: "Russian Manicure (Without Polish)", price: "100" },
      { id: "russian-pedicure-plain", name: "Russian Pedicure (Without Polish)", price: "120" },
      { id: "russian-manicure-gelish", name: "Russian Manicure (With Gelish)", price: "150" },
      { id: "russian-manicure-overlay", name: "Russian Manicure + Overlay (With Gelish)", price: "249" },
      { id: "russian-pedicure-overlay", name: "Russian Pedicure + Overlay (With Gelish)", price: "279" },
    ],
  },
  {
    id: "eyelashes",
    title: "Eyelashes",
    items: [
      { id: "lash-extensions", name: "Eyelash Extensions (Classic)", price: "249" },
      { id: "lash-removal", name: "Eyelash Extension Removal", price: "50" },
      { id: "lash-2d3d", name: "Eyelash Extensions (2D + 3D Volume)", price: "299" },
      { id: "lash-4d", name: "Eyelash Extensions (4D Volume)", price: "349" },
      { id: "lash-refill-classic", name: "Eyelash Refill (Classic)", price: "199" },
      { id: "lash-refill-4d", name: "Eyelash Refill (4D)", price: "299" },
      { id: "lash-mega", name: "Eyelash Extensions (Mega Volume)", price: "349" },
    ],
  },
  {
    id: "hair",
    title: "Hair",
    items: [
      { id: "hair-cut-layers", name: "Layers Haircut (Includes Blow Dry)", price: "150" },
      { id: "hair-wash-addon", name: "Wash (Add-on)", price: "20" },
      { id: "hair-cut-straight", name: "Straight Haircut (Dry Hair)", price: "100" },
      { id: "hair-fringe", name: "Fringe / Bangs Trim", price: "30" },
      { id: "hair-color", name: "Full Hair Colour (Includes Straight Blow Dry)", price: "400–500" },
      { id: "hair-wavy-addon", name: "Wavy Blow Dry (Add-on)", price: "50" },
      { id: "hair-roots", name: "Roots Colour", price: "250–350" },
      { id: "hair-bleach-short", name: "Full Head Bleach – Short Hair", price: "600" },
      { id: "hair-bleach-medium", name: "Full Head Bleach – Medium Hair", price: "700" },
      { id: "hair-bleach-long", name: "Full Head Bleach – Long Hair", price: "800" },
      { id: "hair-toner-short", name: "Hair Toner – Short Hair", price: "200" },
      { id: "hair-toner-medium", name: "Hair Toner – Medium Hair", price: "250" },
      { id: "hair-toner-long", name: "Hair Toner – Long Hair", price: "300" },
      { id: "hair-highlights-top", name: "Top Highlights", price: "200" },
      { id: "hair-highlights-full", name: "Full Highlights", price: "450–600" },
      { id: "hair-ombre", name: "Ombre", price: "400–600" },
    ],
  },
  {
    id: "waxing",
    title: "Waxing",
    items: [
      { id: "wax-botox", name: "Botox", price: "75" },
      { id: "wax-stomach", name: "Stomach Wax", price: "50" },
      { id: "wax-chest", name: "Chest Wax", price: "50" },
      { id: "wax-back", name: "Back Wax", price: "75" },
      { id: "wax-underarm", name: "Underarm Wax", price: "50" },
      { id: "wax-full-body", name: "Full Body Wax (Without Bikini)", price: "350" },
      { id: "wax-full-body-bikini", name: "Full Body Wax (With Bikini)", price: "450" },
      { id: "wax-bikini-line", name: "Bikini Line Wax", price: "50" },
      { id: "wax-full-bikini", name: "Full Bikini Wax", price: "150" },
      { id: "wax-upper-lip", name: "Upper Lip Wax", price: "30" },
      { id: "wax-upper-lip-chin", name: "Upper Lip + Chin Wax", price: "49" },
      { id: "wax-chin", name: "Chin Wax", price: "30" },
      { id: "wax-eyebrows", name: "Eyebrows Wax", price: "40" },
      { id: "wax-side-cheeks", name: "Side Cheeks Wax", price: "45" },
      { id: "wax-full-face", name: "Full Face Wax (With Eyebrows)", price: "120" },
      { id: "wax-half-arm", name: "Half Arm Wax", price: "45" },
      { id: "wax-full-arm", name: "Full Arm Wax", price: "65" },
      { id: "wax-half-leg", name: "Half Leg Wax", price: "55" },
      { id: "wax-full-leg", name: "Full Leg Wax", price: "100" },
      { id: "wax-half-arm-half-leg", name: "Half Arm + Half Leg Wax", price: "99" },
      { id: "wax-full-arm-full-leg", name: "Full Arm + Full Leg Wax", price: "149" },
      { id: "wax-underarm-full-arm", name: "Underarm + Full Arm Wax", price: "99" },
    ],
  },
  {
    id: "threading",
    title: "Threading",
    items: [
      { id: "threading-half-face", name: "Half Face Threading", price: "50" },
      { id: "threading-full-face", name: "Full Face Threading (With Eyebrows)", price: "119" },
      { id: "threading-eyebrow", name: "Eyebrow Threading (Only)", price: "35" },
      { id: "threading-upper-lip", name: "Upper Lip Threading", price: "25" },
      { id: "threading-lip-brows", name: "Upper Lip + Eyebrows Threading", price: "50" },
      { id: "threading-neck", name: "Neck Threading", price: "35" },
      { id: "threading-side-cheeks", name: "Side Cheeks Threading", price: "40" },
    ],
  },
  {
    id: "lamination",
    title: "Lamination",
    items: [
      { id: "brow-lamination", name: "Eyebrow Lamination", price: "200" },
      { id: "brow-tinting", name: "Eyebrow Tinting", price: "50" },
      { id: "lash-lamination", name: "Eyelash Lamination", price: "200" },
      { id: "lash-tinting", name: "Eyelash Tinting", price: "50" },
      { id: "lash-brow-lamination", name: "Eyebrow + Eyelash Lamination", price: "350" },
      { id: "lash-brow-tint-lamination", name: "Eyebrow + Eyelash Tinting + Lamination", price: "399" },
    ],
  },
];

/** Treatments taken off the price list. They can no longer be booked, but bookings
 * made earlier still show the right name, price and commission category. */
export const legacyItems: (MenuItem & { group: string })[] = [
  { id: "pedicure-spa", name: "Spa / Jacuzzi Pedicure", price: "100", group: "nails" },
  { id: "pedicure-gel", name: "Pedicure + Gel", price: "150", group: "nails" },
  { id: "pedicure-jacuzzi-gel", name: "Jacuzzi Pedicure + Gel", price: "170", group: "nails" },
  { id: "manicure-hard-gel", name: "Manicure + Hard Gel", price: "150", group: "nails" },
  { id: "manicure-extension-gel", name: "Manicure + Extension + Gel", price: "200", group: "nails" },
  { id: "extension-refill", name: "Extension Refill", price: "150", group: "nails" },
  { id: "gel-removal", name: "Old Gel Removal", price: "40–50", group: "nails" },
  { id: "nail-design", name: "Nail Design", price: "From 20", group: "nails" },
  { id: "nail-cat-eye", name: "Cat Eye", price: "60", group: "nails" },
  { id: "lash-volume", name: "Volume Eyelashes", price: "250–350", group: "eyelashes" },
  { id: "wax-body", name: "Body Waxing", price: "From 35", group: "waxing" },
  { id: "hair-cut-blow-dry", name: "Haircut + Blow Dry", price: "250", group: "hair" },
  { id: "hair-style", name: "Hair Styling", price: "From 200", group: "hair" },
  { id: "hair-keratin", name: "Hair Keratin", price: "From 390", group: "hair" },
  { id: "wash-blow-dry", name: "Wash + Blow Dry", price: "175", group: "hair" },
  { id: "wash-blow-haircut", name: "Wash + Blow Dry + Haircut", price: "180", group: "hair" },
  { id: "wash-blow-style", name: "Wash + Blow Dry + Hairstyle", price: "220", group: "hair" },
  { id: "haircut-blow-style", name: "Haircut + Blow Dry + Hairstyle", price: "280", group: "hair" },
];

/** Any treatment by id, including ones no longer on the list. */
export const findTreatment = (id: string) =>
  menuItems.find((m) => m.id === id) ?? legacyItems.find((m) => m.id === id);

export const menuItems: MenuItem[] = priceMenu.flatMap((g) => g.items);

/** Prices are free text ("120", "From 20", "40–50", "Price on consultation");
 * anything with a number gets the currency appended. */
export function formatPrice(price: string) {
  return /\d/.test(price) ? `${price} AED` : price;
}

/**
 * The launch offer. Prices in the menu are what customers pay. While `percent`
 * is above 0, the site also shows a higher price struck through, chosen so the
 * price paid is that percentage below it. Set `percent` to 0 to hide it.
 */
export const launchOffer = { percent: 15 };

/**
 * The struck-through price for a price text, rounded up to a whole dirham so the
 * saving is at least `percent`: "100" → "118", "From 200" → "From 236",
 * "40–50" → "48–59". Null when there is no offer or the price has no number
 * ("Price on consultation").
 */
export function strikePrice(price: string): string | null {
  const off = launchOffer.percent;
  if (!(off > 0 && off < 100) || !/\d/.test(price)) return null;
  return price.replace(/\d+(?:\.\d+)?/g, (n) =>
    // Whole fils first, so float noise (e.g. 0.1 + 0.2) can't tip the rounding.
    String(Math.ceil(Math.round((Number(n) * 10000) / (100 - off)) / 100)),
  );
}

/** A showcase card on the page. Quick Book opens the drawer on `bookId`. */
export type Service = {
  id: string;
  name: string;
  collection: string;
  description: string;
  price: string;
  comparePrice?: string;
  duration: string;
  image: string;
  bookId: string;
};

export const services: Service[] = [
  {
    id: "manicure",
    name: "Manicure",
    collection: "Nails & Hands",
    description:
      "Sculpted, buffed, and lacquered — the foundational ritual for hands that speak before you do.",
    price: "from 60",
    duration: "30 min",
    image: "/images/manicure.jpg",
    bookId: "manicure-no-polish",
  },
  {
    id: "pedicure",
    name: "Pedicure",
    collection: "Nails & Hands",
    description:
      "A restorative soak and meticulous finish for feet that carry you through the world.",
    price: "from 100",
    duration: "45 min",
    image: "/images/pedicure.jpg",
    bookId: "pedicure-basic",
  },
  {
    id: "nails",
    name: "Nail Art",
    collection: "Nails & Hands",
    description:
      "Sculptural extensions and hand-painted detail — nails as wearable architecture.",
    price: "from 35",
    duration: "30 min",
    image: "/images/nail-art.jpg",
    bookId: "nail-chrome",
  },
  {
    id: "lashes",
    name: "Lash Suite",
    collection: "The Lash Suite",
    description:
      "Ethereal extensions, individually placed — a flutter that transforms the entire gaze.",
    price: "from 249",
    duration: "120 min",
    image: "/images/lash-suite.jpg",
    bookId: "lash-extensions",
  },
  {
    id: "hair-color",
    name: "Hair Color",
    collection: "Hair Architecture",
    description:
      "Fluid gradients of copper and rose-gold, painted by hand for dimension that moves with you.",
    price: "from 400",
    duration: "120 min",
    image: "/images/hair-color.jpg",
    bookId: "hair-color",
  },
  {
    id: "haircut",
    name: "Haircut",
    collection: "Hair Architecture",
    description:
      "Precision cuts shaped to your bone structure — the architecture of a silhouette.",
    price: "from 100",
    duration: "60 min",
    image: "/images/haircut.jpg",
    bookId: "hair-cut-layers",
  },
];

/** Only sections that are on the page. */
export const navLinks = [
  { label: "Treatments", href: "#collection" },
  { label: "Ritual", href: "#about" },
  { label: "Experience", href: "#experience" },
  { label: "Visit", href: "#visit" },
];

export const galleryItems = [
  {
    src: "/images/gallery-lashes.jpg",
    span: "row-span-2",
    technique: "Soft natural lashes",
    speed: 50,
  },
  {
    src: "/images/gallery-manicure.jpg",
    span: "",
    technique: "Sculpted nude manicure",
    speed: -30,
  },
  {
    src: "/images/gallery-balayage.jpg",
    span: "row-span-2",
    technique: "Caramel balayage",
    speed: 40,
  },
  {
    src: "/images/gallery-beige.jpg",
    span: "",
    technique: "Beige serenity",
    speed: -40,
  },
];

export const testimonials = [
  {
    quote:
      "I have never felt more held. The lash suite is not a treatment — it is a meditation. I left a different woman.",
    name: "Rania M.",
    detail: "Lash Suite · monthly ritual",
  },
  {
    quote:
      "Leila read my hair like a canvas. The copper she painted moves like liquid light. I have never received so many quiet glances.",
    name: "Sophia D.",
    detail: "Hair Color · first visit",
  },
  {
    quote:
      "The nails are sculpture. Six weeks later, still flawless. Dimera is the only place my hands trust.",
    name: "Hala K.",
    detail: "Nail Art · devotee",
  },
];

/** The team. "any" isn't a person: it means no one has been chosen yet. */
export const stylists = [
  { id: "any", name: "No Preference", role: "First available artisan" },
  { id: "joy", name: "Joy", role: "Dimera team" },
  { id: "alexi", name: "Alexi", role: "Dimera team" },
  { id: "monzour", name: "Monzour", role: "Dimera team" },
];

/** The people who can be given a booking. */
export const team = stylists.filter((s) => s.id !== "any");

/** Earlier placeholder names. Old bookings may still carry them, so they stay
 * readable, but nobody can be assigned to them. */
export const formerTeam: Record<string, string> = {
  amira: "Amira",
  leila: "Leila",
  yasmin: "Yasmin",
  noor: "Noor",
};

export const timeSlots = [
  "10:00",
  "11:30",
  "13:00",
  "14:30",
  "16:00",
  "17:30",
  "19:00",
];

export const contact: {
  address: string[];
  mapsUrl: string;
  hours: string[];
  /** The salon's number, as customers read it, and as a tel: link. */
  phone: string;
  phoneHref: string;
  /** The salon's WhatsApp number (the same line as the phone), and a chat link
   * that opens with a ready message. */
  whatsapp: string;
  whatsappHref: string;
  instagram: string;
  instagramUrl: string;
} = {
  address: ["Al Abeir, Shop No. 6, JVC", "Dubai, United Arab Emirates"],
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Al+Abeir+Shop+6+Jumeirah+Village+Circle+Dubai",
  hours: ["Mon — Sat · 10:00 — 22:00", "Sunday · By appointment"],
  phone: "+971 55 876 8357",
  phoneHref: "tel:+971558768357",
  whatsapp: "+971 55 876 8357",
  whatsappHref: `https://wa.me/971558768357?text=${encodeURIComponent("Hello Dimera, I'd like to ask about an appointment.")}`,
  instagram: "@dimera.beauty",
  instagramUrl: "https://www.instagram.com/dimera.beauty",
};

/** A WhatsApp chat link to the salon that opens with `text` ready to send. */
export function whatsappLink(text: string) {
  return `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/** The salon's rating on Google, shown on the front page. Update when it changes. */
export const googleRating = { score: "5.0", url: contact.mapsUrl };

export const ease = [0.16, 1, 0.3, 1] as const;

/** How long each treatment takes, in minutes. PROVISIONAL: the salon must confirm
 * these. They decide which times can be booked, so a wrong value either blocks
 * good slots or allows overlaps. Anything not listed falls back to 60. */
export const serviceMinutes: Record<string, number> = {
  // Waxing
  "wax-botox": 30, "wax-stomach": 20, "wax-chest": 20, "wax-back": 30, "wax-underarm": 15,
  "wax-full-body": 120, "wax-full-body-bikini": 150, "wax-bikini-line": 15, "wax-full-bikini": 30,
  "wax-upper-lip": 10, "wax-upper-lip-chin": 15, "wax-chin": 10, "wax-eyebrows": 15,
  "wax-side-cheeks": 10, "wax-full-face": 30, "wax-half-arm": 20, "wax-full-arm": 30,
  "wax-half-leg": 30, "wax-full-leg": 45, "wax-half-arm-half-leg": 45, "wax-full-arm-full-leg": 60,
  "wax-underarm-full-arm": 40,
  // Nails
  "manicure-no-polish": 30, "pedicure-basic": 45, "manicure-gelish": 60, "pedicure-gelish": 75,
  "manicure-polish": 45, "pedicure-polish": 60, "polish-change": 20, "manicure-pedicure": 90,
  "manicure-pedicure-gelish": 120, "manicure-pedicure-french": 135, "gelish-change": 30,
  "nail-chrome": 30, "nail-ombre": 30, "nail-extensions": 120, "nail-refill": 90,
  "manicure-fake-nails": 90, "princess-kids": 45, "princess-polish": 20,
  "russian-manicure-polish": 60, "russian-pedicure-polish": 75, "russian-manicure-plain": 45,
  "russian-pedicure-plain": 60, "russian-manicure-gelish": 75, "russian-manicure-overlay": 90,
  "russian-pedicure-overlay": 105,
  "pedicure-gelish-french": 90, "manicure-pedicure-polish": 105, "gelish-removal": 20,
  "hard-gel-removal": 30,
  // Eyelashes
  "lash-extensions": 120, "lash-removal": 30, "lash-2d3d": 150, "lash-4d": 150,
  "lash-refill-classic": 75, "lash-refill-4d": 90, "lash-mega": 165,
  // Threading
  "threading-half-face": 20, "threading-full-face": 30, "threading-eyebrow": 15,
  "threading-lip-brows": 20, "threading-neck": 15, "threading-side-cheeks": 10,
  // Lamination
  "brow-lamination": 45, "brow-tinting": 20, "lash-lamination": 60, "lash-tinting": 20,
  "lash-brow-lamination": 90, "lash-brow-tint-lamination": 105,
  // Hair
  "hair-cut-layers": 60, "hair-wash-addon": 15, "hair-cut-straight": 45, "hair-fringe": 15,
  "hair-color": 150, "hair-wavy-addon": 30, "hair-roots": 90, "hair-bleach-short": 150,
  "hair-bleach-medium": 180, "hair-bleach-long": 240, "hair-toner-short": 45,
  "hair-toner-medium": 60, "hair-toner-long": 75, "hair-highlights-top": 90,
  "hair-highlights-full": 180, "hair-ombre": 180,
  // Taken off the list; kept so earlier bookings keep their length
  "pedicure-spa": 60, "pedicure-gel": 75, "pedicure-jacuzzi-gel": 90, "manicure-hard-gel": 75,
  "manicure-extension-gel": 120, "extension-refill": 90, "gel-removal": 30, "nail-design": 30,
  "nail-cat-eye": 30, "lash-volume": 150, "wax-body": 45, "threading-upper-lip": 10,
  "hair-cut-blow-dry": 60, "hair-style": 60, "hair-keratin": 180, "wash-blow-dry": 45,
  "wash-blow-haircut": 75, "wash-blow-style": 75, "haircut-blow-style": 90,
};

export const serviceDuration = (id: string) => serviceMinutes[id] ?? 60;

/** When the salon closes (24h): the 22:00 in the opening hours above. */
export const salonCloses = "22:00";
