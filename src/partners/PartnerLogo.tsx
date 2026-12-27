import type { CSSProperties } from "react";
import type { Partner } from "./partners";

export const partnerColours = (partner: Partner) =>
  ({
    "--tile": partner.colour,
    "--ink": partner.ink === "dark" ? "#07144f" : "#fff",
  }) as CSSProperties;

/** Sized by area, so a long name and a square symbol carry equal weight. */
export default function PartnerLogo({
  partner,
  alt = partner.name,
}: {
  partner: Partner;
  alt?: string;
}) {
  const { slug, width, height } = partner;
  const share = Math.min(66, 30 * Math.sqrt(width / height));
  return (
    <img
      className="pt-logo"
      src={`/partner-logos/${slug}.webp`}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      style={{
        width: `${share.toFixed(1)}%`,
        // Small originals stay small instead of blurring.
        maxWidth: width < 300 ? width * 1.6 : undefined,
      }}
    />
  );
}
