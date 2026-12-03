import { formatPrice, launchOffer, offerPrice } from "@/lib/data";

/**
 * The price to show. While the launch offer runs: the offer price, then the
 * normal price struck through. Otherwise the price, with any older price struck.
 */
export default function Price({
  price,
  comparePrice,
}: {
  price: string;
  comparePrice?: string;
}) {
  const offer = offerPrice(price);
  if (offer) {
    return (
      <>
        <span className="sr-only">{launchOffer.percent}% launch offer: </span>
        {formatPrice(offer)}
        <s className="ml-2 opacity-50">
          <span className="sr-only">normal price </span>
          {formatPrice(price)}
        </s>
      </>
    );
  }
  return (
    <>
      {comparePrice && comparePrice !== price && (
        <s className="mr-2 opacity-50">
          <span className="sr-only">Was </span>
          {formatPrice(comparePrice)}
        </s>
      )}
      {comparePrice && comparePrice !== price && (
        <span className="sr-only">now </span>
      )}
      {formatPrice(price)}
    </>
  );
}
