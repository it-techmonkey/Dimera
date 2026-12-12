import { formatPrice, launchOffer, strikePrice } from "@/lib/data";

/**
 * The price to show. While the launch offer runs: the price, then a higher price
 * struck through (the price paid is the offer percentage below it).
 */
export default function Price({
  price,
  comparePrice,
}: {
  price: string;
  comparePrice?: string;
}) {
  const strike = strikePrice(price);
  if (strike) {
    return (
      <>
        <span className="sr-only">{launchOffer.percent}% launch offer: </span>
        {formatPrice(price)}
        <s className="ml-2 opacity-50">
          <span className="sr-only">was </span>
          {formatPrice(strike)}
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
