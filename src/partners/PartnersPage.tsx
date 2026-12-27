import { useState, type CSSProperties, type MouseEvent } from "react";
import { BrandMark } from "../Brand";
import PartnerLogo, { partnerColours } from "./PartnerLogo";
import { PARTNERS, isFeatured, type Partner } from "./partners";
import "./partners.css";

type Navigate = (path: string) => void;
type Props = { path: string; onNavigate: Navigate };

const JOIN =
  "https://github.com/Josh-Gi3r/blueballs/issues/new?template=design_partner.yml";
const REGIONS = [
  "All",
  ...[...new Set(PARTNERS.map(({ region }) => region))].sort(),
];

const follow =
  (href: string, onNavigate: Navigate) => (event: MouseEvent<HTMLElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    onNavigate(href);
  };

function Tile({
  partner,
  featured,
  onNavigate,
}: {
  partner: Partner;
  featured?: boolean;
  onNavigate: Navigate;
}) {
  const href = `/partners/${partner.slug}`;
  return (
    <a
      className={`pt-tile${featured ? " pt-big" : ""}`}
      style={partnerColours(partner)}
      href={href}
      onClick={follow(href, onNavigate)}
    >
      <PartnerLogo partner={partner} alt="" />
      <span className="pt-cap">
        <b>{partner.name}</b>
        <i>{partner.where}</i>
      </span>
    </a>
  );
}

function Wall({ onNavigate }: { onNavigate: Navigate }) {
  const [region, setRegion] = useState("All");
  const shown = PARTNERS.filter(
    (partner) => region === "All" || partner.region === region,
  );
  const featured = shown.filter((_, i) => isFeatured(i, shown.length)).length;
  const rest = {
    "--of4": 4 - ((shown.length + featured * 3) % 4),
    "--of2": 2 - ((shown.length + featured) % 2),
  } as CSSProperties;
  return (
    <>
      <section className="pt-section" id="wall">
        {REGIONS.length > 2 && (
          <div className="pt-filter" role="group" aria-label="Region">
            {REGIONS.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={region === name}
                onClick={() => setRegion(name)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <div className="pt-wall">
          {shown.map((partner, i) => (
            <Tile
              key={partner.slug}
              partner={partner}
              featured={isFeatured(i, shown.length)}
              onNavigate={onNavigate}
            />
          ))}
          <a className="pt-join" style={rest} href={JOIN}>
            <b>Your logo here</b>
            <span>Join the wall</span>
          </a>
        </div>
      </section>
    </>
  );
}

function PartnerPage({
  partner,
  onNavigate,
}: {
  partner: Partner;
  onNavigate: Navigate;
}) {
  const { name, slug, what, where, url } = partner;
  const at = PARTNERS.indexOf(partner);
  const more = [1, 2, 3, 4]
    .map((step) => PARTNERS[(at + step) % PARTNERS.length])
    .filter((other, i, all) => other !== partner && all.indexOf(other) === i);
  const picture = `/partner-share/${slug}.png`;
  return (
    <div className="pt-page">
      <section className="pt-panel" style={partnerColours(partner)}>
        <span className="pt-duo">
          <BrandMark size={16} />
          Blueballs and {name}
        </span>
        <PartnerLogo partner={partner} />
        <p>{what}</p>
      </section>
      <section className="pt-about">
        <div>
          <h1>Meet {name}.</h1>
          <p>Where it works: {where}.</p>
          <div className="pt-go">
            <a href={url} target="_blank" rel="noopener">
              Visit {name}
            </a>
            <a href="/cards" onClick={follow("/cards", onNavigate)}>
              Design your own card
            </a>
          </div>
        </div>
        <figure>
          <img
            src={picture}
            width={1200}
            height={630}
            alt={`${name} on Blueballs`}
          />
          <figcaption>
            <a href={picture} download={`${slug}-blueballs.png`}>
              Download this picture
            </a>
          </figcaption>
        </figure>
      </section>
      {more.length > 0 && (
        <section className="pt-more">
          <h2>More partners and friends</h2>
          <div className="pt-wall">
            {more.map((other) => (
              <Tile key={other.slug} partner={other} onNavigate={onNavigate} />
            ))}
          </div>
          <a
            className="pt-all"
            href="/partners"
            onClick={follow("/partners", onNavigate)}
          >
            See everyone
          </a>
        </section>
      )}
    </div>
  );
}

export default function PartnersPage({ path, onNavigate }: Props) {
  const slug = path.slice("/partners/".length);
  const partner = PARTNERS.find((entry) => entry.slug === slug);
  return partner ? (
    <PartnerPage partner={partner} onNavigate={onNavigate} />
  ) : (
    <Wall onNavigate={onNavigate} />
  );
}

/** The partners' cards on the Cards page. */
export function PartnerCards({ onNavigate }: { onNavigate: Navigate }) {
  if (!PARTNERS.length) return null;
  return (
    <section className="pt-cards" id="partner-cards">
      <h2>Partners and friends</h2>
      <p>Drawn by Blueballs in each company&rsquo;s own colours.</p>
      <div>
        {PARTNERS.map((partner) => {
          const href = `/partners/${partner.slug}`;
          return (
            <a
              key={partner.slug}
              className="pt-card"
              style={partnerColours(partner)}
              href={href}
              onClick={follow(href, onNavigate)}
            >
              <PartnerLogo partner={partner} alt="" />
              <svg viewBox="0 0 38 30" aria-hidden="true">
                <rect x="1" y="1" width="36" height="28" rx="5" />
                <path d="M1 11h12v8H1M37 11H25v8h12M13 1v28M25 1v28" />
              </svg>
              <span className="pt-cap">
                <b>{partner.name}</b>
                <i>{partner.where}</i>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
