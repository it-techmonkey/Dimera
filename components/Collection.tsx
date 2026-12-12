"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { launchOffer, priceMenu } from "@/lib/data";
import Price from "./Price";

const phoneQuery = "(max-width: 767px)";
const subscribePhone = (onChange: () => void) => {
  const query = window.matchMedia(phoneQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const isPhone = () => window.matchMedia(phoneQuery).matches;

const categoryImages: Record<string, string> = {
  nails: "/images/manicure.jpg",
  eyelashes: "/images/lash-suite.jpg",
  lamination: "/images/gallery-lashes.jpg",
  threading: "/images/hero-mobile-salon.jpg",
  hair: "/images/hair-color.jpg",
  waxing: "/images/hero-silk.jpg",
};

const treatmentCount = priceMenu.reduce((n, g) => n + g.items.length, 0);

export default function Collection({ onBook }: { onBook: (id: string) => void }) {
  const [active, setActive] = useState(priceMenu[0].id);
  // Until a visitor picks a category, desktop shows the first one open. Phones start with
  // all of them closed, so the six categories fit on one screen instead of after 29 nail treatments.
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const open = picked !== undefined ? picked : phone ? null : priceMenu[0].id;
  const group = priceMenu.find((item) => item.id === active) ?? priceMenu[0];

  return (
    <section id="collection" className="treatment-section section-wrap" aria-labelledby="collection-title">
      <div className="section-rule"><span>The Collection</span><span>{treatmentCount} treatments · {priceMenu.length} categories</span></div>
      <div className="treatment-heading">
        <div><p className="eyebrow">The full menu</p><h2 id="collection-title" tabIndex={-1}>Find your ritual.</h2></div>
        <p>Explore the treatments and choose the one that fits your moment.</p>
      </div>
      {launchOffer.percent > 0 && (
        <p className="launch-offer" role="note">
          <strong>{launchOffer.percent}% launch offer</strong>
          <span>on every treatment. The prices shown are the offer prices.</span>
        </p>
      )}
      <div className="treatment-layout">
        <div className="treatment-image collection-desktop-image" aria-hidden="true">
          <Image key={group.id} src={categoryImages[group.id]} alt="" fill sizes="(min-width: 768px) 42vw, 100vw" className="directory-photo is-current" />
          <span className="image-frame" />
        </div>
        <div className="treatment-menu">
          {priceMenu.map((category, index) => {
            const expanded = open === category.id;
            return (
              <div className="portal-group collection-group" key={category.id}>
                <h3>
                  <button
                    type="button"
                    className="collection-category"
                    aria-expanded={expanded}
                    aria-controls={`collection-panel-${category.id}`}
                    onClick={(event) => {
                      const heading = event.currentTarget;
                      setActive(category.id);
                      setPicked(expanded ? null : category.id);
                      // Closing a long category above can move this one off the top of the screen.
                      requestAnimationFrame(() => {
                        if (heading.getBoundingClientRect().top < 60) heading.scrollIntoView({ block: "start", behavior: "instant" });
                      });
                    }}
                  >
                    <span className="collection-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="collection-name">{category.title}</span>
                    <span className="collection-count">{category.items.length} treatments</span>
                    <span className="collection-symbol" aria-hidden="true">{expanded ? "−" : "+"}</span>
                  </button>
                </h3>
                <div id={`collection-panel-${category.id}`} className="collection-panel" hidden={!expanded}>
                  <div className="collection-mobile-image" aria-hidden="true">
                    <Image src={categoryImages[category.id]} alt="" fill sizes="(max-width: 767px) 90vw, 1px" />
                  </div>
                  <ul>
                    {category.items.map((item) => (
                      <li key={item.id}>
                        <button type="button" className="portal-service collection-service" onClick={() => onBook(item.id)}>
                          <span className="service-name">{item.name}</span>
                          <span className="service-rule" aria-hidden="true" />
                          <span className="service-meta"><Price price={item.price} comparePrice={item.comparePrice} /></span>
                          <span className="collection-arrow" aria-hidden="true">↗</span>
                          <span className="sr-only">— book this treatment</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
          <p className="collection-note">All prices in AED.{launchOffer.percent > 0 && " The launch offer is included."} Ranged services are confirmed with your artisan before treatment begins.</p>
        </div>
      </div>
    </section>
  );
}
