import { useState, type CSSProperties } from "react";
import { BrandMark } from "../Brand";
import { trackGrowthEvent } from "../growth/events";
import { encodeBlueprintShare } from "./share";
import { BLUEPRINT_TEMPLATES, type BlueprintTemplate } from "./templates";
import "./BlueprintLibrary.css";

type BlueprintLibraryProps = {
  onNavigate: (path: string) => void;
};

function openPath(
  template: BlueprintTemplate,
  destination: "inspect" | "fork",
  onNavigate: (path: string) => void,
) {
  const hash = encodeBlueprintShare(template);
  if (!hash) return;
  trackGrowthEvent(
    destination === "inspect"
      ? "blueprint_template_open"
      : "blueprint_template_fork",
    {
      template: template.id,
      category: template.category,
      markets: template.markets.length,
      capabilities: template.capabilities.length,
    },
  );
  onNavigate(`${destination === "inspect" ? "/blueprint" : "/sandbox"}${hash}`);
}

const DOES: Record<string, string> = {
  accounts: "Accounts in several currencies",
  onboarding: "Sign-up and identity checks",
  business: "Company accounts and approvals",
  transfers: "Send and receive money",
  cards: "Issue cards and set limits",
  fx: "Exchange one currency for another",
  payment_links: "Get paid with a link",
  savings: "Savings pots",
  wallets: "Stablecoin wallets",
  webhooks: "Live updates to your systems",
};
const RAILS: Record<string, string> = {
  paynow: "PayNow",
  wire: "Wire transfer",
  faster_payments: "Faster Payments",
  sepa: "SEPA",
  sepa_instant: "SEPA Instant",
};
const PLACES: Record<string, string> = {
  SG: "Singapore",
  MY: "Malaysia",
  GB: "United Kingdom",
  GLOBAL: "Worldwide",
};
const BALANCES: Record<string, string> = {
  SGD: "8,412.60",
  MYR: "5,930.15",
  GBP: "6,204.85",
  EUR: "3,071.15",
  USD: "2,480.40",
  USDC: "1,950.00",
  EURC: "1,120.00",
};
const ACTIONS: [string, string][] = [
  ["transfers", "Send"],
  ["fx", "Exchange"],
  ["payment_links", "Get paid"],
  ["savings", "Save"],
  ["wallets", "Wallet"],
];

/** A sample app screen drawn only from what the Blueprint includes. */
function Phone({ template }: { template: BlueprintTemplate }) {
  const [currency, setCurrency] = useState(template.currencies[0]);
  const can = (name: string) => template.capabilities.includes(name);
  return (
    <div className="bp-phone" role="group" aria-label="Example app screen">
      <div className="bp-app">
        <BrandMark size={9} />
        <b>{template.name}</b>
      </div>
      <p className="bp-balance" aria-live="polite">
        <small>{currency} balance</small>
        {BALANCES[currency]}
      </p>
      <div className="bp-actions">
        {ACTIONS.filter(([name]) => can(name))
          .slice(0, 3)
          .map(([name, label]) => (
            <span key={name}>{label}</span>
          ))}
      </div>
      {can("cards") && (
        <div className="bp-card">
          <b>Debit</b>
          <span>•••• 2047</span>
        </div>
      )}
      <div className="bp-money">
        {template.currencies.slice(0, can("cards") ? 3 : 5).map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={code === currency}
            onClick={() => setCurrency(code)}
          >
            <span>{code}</span>
            <b>{BALANCES[code]}</b>
          </button>
        ))}
      </div>
      {!can("cards") && (
        <dl className="bp-latest">
          <div>
            <dt>{can("payment_links") ? "Paid by link" : "Received"}</dt>
            <dd>+640.00</dd>
          </div>
          <div>
            <dt>{can("fx") ? "Exchanged" : "Sent"}</dt>
            <dd>−215.50</dd>
          </div>
        </dl>
      )}
      <small className="bp-example">Example balances</small>
    </div>
  );
}

export default function BlueprintLibrary({
  onNavigate,
}: BlueprintLibraryProps) {
  const [picked, setPicked] = useState(BLUEPRINT_TEMPLATES[0]);
  return (
    <>
      <section
        className="bp-stage"
        style={{ "--accent": picked.accent } as CSSProperties}
      >
        <img
          key={picked.photo}
          className="bp-photo"
          src={`/next/${picked.photo}.webp`}
          alt=""
        />
        <div className="bp-in">
          <h1>Pick a product. Make it yours.</h1>
          <div className="bp-pick" key={picked.id}>
            <h2>{picked.name}</h2>
            <p>{picked.description}</p>
            <div className="bp-go">
              <button
                type="button"
                onClick={() => openPath(picked, "fork", onNavigate)}
              >
                Build this one
              </button>
              <button
                type="button"
                onClick={() => openPath(picked, "inspect", onNavigate)}
              >
                See the plan
              </button>
            </div>
          </div>
          <Phone key={`phone-${picked.id}`} template={picked} />
          <div className="bp-tabs" role="group" aria-label="Products">
            {BLUEPRINT_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                aria-pressed={template === picked}
                onClick={() => setPicked(template)}
              >
                <img src={`/next/${template.photo}-small.webp`} alt="" />
                <span>{template.name}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="bp-inside">
        <div>
          <h2>What’s in {picked.name}</h2>
          <ul>
            {picked.capabilities.map((name) => (
              <li key={name}>{DOES[name] ?? name}</li>
            ))}
          </ul>
        </div>
        <dl>
          <dt>Where</dt>
          <dd>{picked.markets.map((m) => PLACES[m] ?? m).join(", ")}</dd>
          <dt>Currencies</dt>
          <dd>{picked.currencies.join(", ")}</dd>
          <dt>How money moves</dt>
          <dd>{picked.rails.map((r) => RAILS[r] ?? r).join(", ")}</dd>
        </dl>
      </section>

      <section className="bp-more">
        <button type="button" onClick={() => onNavigate("/sandbox")}>
          <b>Have your own idea?</b>
          <span>Start from scratch in the sandbox</span>
        </button>
        <a
          href="https://github.com/Josh-Gi3r/blueballs/issues/new?template=showcase.yml"
          target="_blank"
          rel="noreferrer"
        >
          <b>Built something already?</b>
          <span>Share your build on GitHub</span>
        </a>
      </section>
    </>
  );
}
