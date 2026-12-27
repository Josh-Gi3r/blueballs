import "./page-hero.css";

type Hero = {
  photo: string;
  title: string;
  lead: string;
  /** Mirrors the photo so the sphere sits clear of the words. */
  mirror?: boolean;
  actions: [label: string, href: string][];
};

const ISSUE =
  "https://github.com/Josh-Gi3r/blueballs/issues/new?template=design_partner.yml";

/** One opening for every public page. Home and Blueprints have their own. */
export const HEROES: Record<string, Hero> = {
  "/products": {
    photo: "cafe",
    title: "Every part of a bank, ready to run.",
    lead: "Accounts, cards, transfers, onboarding, a ledger and wallets behind one reference API. Start from these flows, then connect the services and controls you need for production.",
    actions: [
      ["Try the sandbox", "/sandbox"],
      ["Read the API", "/developers"],
    ],
  },
  "/fx": {
    photo: "port",
    title: "Build and operate your own FX market.",
    lead: "One place for policy, pricing, liquidity, execution, treasury and reconciliation. Set up a currency pair and watch the engine build the route.",
    actions: [
      ["Run the walkthrough", "#walkthrough"],
      ["Net your payments", "/fx/check"],
    ],
  },
  "/fx/check": {
    photo: "ferry",
    title: "See which FX payments cancel out.",
    lead: "Payments in different currencies can settle one another, even when no two of them match. Only the leftover needs a dealer. Paste yours and watch it happen.",
    actions: [["Paste your payments", "#fxc-payments"]],
  },
  "/developers": {
    photo: "workshop",
    title: "Use the reference API.",
    lead: "Create a sandbox key, send JSON and inspect the response. This is reference behaviour, not a production banking service.",
    actions: [
      ["Browse the API", "#doc-api"],
      ["Follow a guide", "/guides"],
    ],
  },
  "/cards": {
    photo: "market",
    title: "Build your custom card.",
    lead: "Choose funding, custody, spend model and network. See the card and how it works, then compare it with real programmes already in market.",
    actions: [
      ["Design a card", "#card-builder"],
      ["Compare the market", "#card-market"],
    ],
  },
  "/ecosystem": {
    photo: "tower",
    mirror: true,
    title: "Find the services your product needs.",
    lead: "Research, shortlist and compare companies across banking, identity, payments, cards, custody, stablecoins and FX. You decide what powers your product.",
    actions: [["Browse the directory", "#eco-directory"]],
  },
  "/proof": {
    photo: "campus",
    title: "Financial infrastructure should show its work.",
    lead: "See the exact source version running on the site, the banking API and the FX engine, and every check a release must pass before it goes out.",
    actions: [
      ["See what is live", "#live"],
      ["Read the source", "https://github.com/Josh-Gi3r/blueballs"],
    ],
  },
  "/partners": {
    photo: "studio",
    title: "Partners and friends.",
    lead: "Neobanks, cards and stablecoin apps from around the world. Find one that works where you live.",
    actions: [["Meet them", "#wall"]],
  },
  "/contact": {
    photo: "hall",
    title: "Take Blueballs from open source to your market.",
    lead: "Blueballs is free to use. If you want the project involved in designing, integrating, deploying or operating it, start here.",
    actions: [
      ["Become a design partner", ISSUE],
      ["Inspect the API", "/developers"],
    ],
  },
};

export default function PageHero({ path }: { path: string }) {
  const hero = HEROES[path];
  if (!hero) return null;
  return (
    <section className="ph">
      <img
        src={`/next/${hero.photo}.webp`}
        className={hero.mirror ? "ph-mirror" : undefined}
        alt=""
        fetchPriority="high"
      />
      <div className="ph-in">
        <h1>{hero.title}</h1>
        <p>{hero.lead}</p>
        <div className="ph-go">
          {hero.actions.map(([label, href]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
