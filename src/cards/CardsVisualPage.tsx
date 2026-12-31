import { useMemo, useState, type ChangeEvent, type CSSProperties } from "react";
import { CARD_PROGRAMS, type CardProgram, type CustodyModel } from "./data";
import "./cards-visual-page.css";
import { PartnerCards } from "../partners/PartnersPage";
import ShowMore, { useBatch } from "../ShowMore";

type Props = { onNavigate: (path: string) => void };
type Filter =
  | "all"
  | CustodyModel
  | "Visa"
  | "Mastercard"
  | "Consumer"
  | "Business"
  | "legacy";
type BuilderNetwork = "Visa" | "Mastercard";
type BuilderFunding = "USDC" | "USDT" | "Fiat" | "Multi-asset";
type BuilderCustody = "Self-custodial" | "Custodial" | "Hybrid";
type BuilderModel =
  "Pre-funded" | "JIT spend" | "Collateralised" | "Earn until spend";
type BuilderTone = "Blueballs navy" | "Midnight" | "Silver" | "Electric blue";
type Brand = [name: string, background: string, ink: string, accent?: string];

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All current" },
  { id: "Self-custodial", label: "Self-custody" },
  { id: "Custodial", label: "Custodial" },
  { id: "Hybrid", label: "Hybrid" },
  { id: "Visa", label: "Visa" },
  { id: "Mastercard", label: "Mastercard" },
  { id: "Consumer", label: "Consumer" },
  { id: "Business", label: "Business" },
  { id: "legacy", label: "Legacy" },
];

const BRANDS: Record<string, Brand> = {
  metamask: [
    "MetaMask",
    "linear-gradient(145deg,#17120e,#33241a)",
    "#fff",
    "#f6851b",
  ],
  "gnosis-pay": [
    "Gnosis Pay",
    "linear-gradient(145deg,#07052b,#1b1857)",
    "#fff",
    "#cdff70",
  ],
  kast: ["KAST", "linear-gradient(145deg,#0b0b0b,#2b2b2e)", "#fff"],
  etherfi: [
    "ether.fi",
    "linear-gradient(145deg,#17161f,#3a3466)",
    "#fff",
    "#a99cff",
  ],
  plasma: ["Plasma", "linear-gradient(145deg,#1c1615,#3a302e)", "#fff"],
  avalanche: ["Avalanche", "linear-gradient(145deg,#e84142,#c92c2e)", "#fff"],
  safepal: ["SafePal", "linear-gradient(145deg,#4a21ef,#3414b8)", "#fff"],
  solflare: ["Solflare", "linear-gradient(145deg,#ffef46,#ffe21a)", "#07144f"],
  nexo: ["Nexo", "linear-gradient(145deg,#0a0c10,#252a33)", "#fff", "#e9dfce"],
  redotpay: ["RedotPay", "linear-gradient(145deg,#e5173a,#b90e2b)", "#fff"],
  minipay: ["MiniPay", "linear-gradient(145deg,#0b8f5b,#076a43)", "#fff"],
  "crypto-com": [
    "Crypto.com",
    "linear-gradient(145deg,#03316c,#06204a)",
    "#fff",
  ],
  okx: ["OKX", "linear-gradient(145deg,#0a0a0a,#2a2a2a)", "#fff"],
  bybit: [
    "Bybit",
    "linear-gradient(145deg,#101014,#2b2b31)",
    "#fff",
    "#f7a600",
  ],
  brighty: ["Brighty", "linear-gradient(145deg,#0a0a0a,#26262a)", "#fff"],
  "bitget-wallet": [
    "Bitget Wallet",
    "linear-gradient(145deg,#04202a,#0b3b49)",
    "#fff",
    "#1ee9f2",
  ],
  "wirex-one": ["Wirex", "linear-gradient(145deg,#f3a23c,#5a2a0b)", "#fff"],
  "ledger-cl": ["Ledger", "linear-gradient(145deg,#111111,#333333)", "#fff"],
  krak: ["Kraken", "linear-gradient(145deg,#7132f5,#5a1fd6)", "#fff"],
  "1inch": ["1inch", "linear-gradient(145deg,#0b0b0b,#2a2a2e)", "#fff"],
  tria: ["Tria", "linear-gradient(145deg,#0a0a0a,#262628)", "#fff"],
  kolo: ["Kolo", "linear-gradient(145deg,#0b1f15,#14422b)", "#fff", "#2fe27a"],
  avici: ["Avici", "linear-gradient(145deg,#ececec,#cfcfd2)", "#07144f"],
  exa: ["Exa", "linear-gradient(145deg,#171a1a,#343a3a)", "#fff"],
  tuyo: ["Tuyo", "linear-gradient(145deg,#00ff59,#00e04e)", "#07144f"],
  karta: ["Karta", "linear-gradient(145deg,#c8ff00,#b0e200)", "#07144f"],
  cypher: [
    "Cypher",
    "linear-gradient(145deg,#2a2118,#4a3a22)",
    "#fff",
    "#f7c64a",
  ],
  ready: ["Ready", "linear-gradient(145deg,#ffe9df,#ffd2bf)", "#07144f"],
  bfinance: ["BFinance", "linear-gradient(145deg,#3a50ff,#2436cc)", "#fff"],
  holyheld: ["Holyheld", "linear-gradient(145deg,#f4f4f6,#dcdce2)", "#07144f"],
  solayer: [
    "Solayer",
    "linear-gradient(145deg,#0b4d40,#07362d)",
    "#fff",
    "#d3f2c8",
  ],
  "phantom-cash": [
    "Phantom",
    "linear-gradient(145deg,#ab9ff2,#9486ec)",
    "#07144f",
  ],
  hyperbeat: ["Hyperbeat", "linear-gradient(145deg,#0a0a0a,#26262a)", "#fff"],
  bleap: ["Bleap", "linear-gradient(145deg,#17181a,#34363b)", "#fff"],
  coca: ["COCA", "linear-gradient(145deg,#0a1230,#1b2f8a)", "#fff"],
  oobit: ["Oobit", "linear-gradient(145deg,#e00063,#b3004f)", "#fff"],
  xapo: ["Xapo Bank", "linear-gradient(145deg,#b5471a,#8a3211)", "#fff"],
  lemon: ["Lemon", "linear-gradient(145deg,#00d15a,#00b84f)", "#07144f"],
  bingx: ["BingX", "linear-gradient(145deg,#0a3cff,#082cc0)", "#fff"],
  "western-union": [
    "Western Union",
    "linear-gradient(145deg,#ffdd00,#f5cf00)",
    "#07144f",
  ],
  "bitpay-legacy": [
    "BitPay",
    "linear-gradient(145deg,#0b1f66,#152f8f)",
    "#fff",
  ],
};

const TONES: Record<BuilderTone, string> = {
  "Blueballs navy": "linear-gradient(145deg,#07144f,#12358d)",
  Midnight: "linear-gradient(145deg,#05070d,#1a2235)",
  Silver: "linear-gradient(145deg,#bfc5cf,#f5f7fa)",
  "Electric blue": "linear-gradient(145deg,#0647e8,#1887ff)",
};

const PATTERNS = [
  {
    name: "Wallet-native spending",
    desc: "Assets stay under user control until the card needs them.",
    ids: ["metamask", "solflare", "minipay", "bleap"],
    flow: ["WALLET", "AUTHORISATION", "ISSUER", "NETWORK"],
  },
  {
    name: "Stablecoin neobank",
    desc: "Stablecoin balances sit inside an account product with card access layered on top.",
    ids: ["kast", "brighty", "plasma"],
    flow: ["STABLECOIN", "ACCOUNT", "CARD PROGRAMME", "NETWORK"],
  },
  {
    name: "Exchange account",
    desc: "A custodial trading account becomes the source of funds for everyday card spend.",
    ids: ["okx", "krak", "bybit", "crypto-com"],
    flow: ["ACCOUNT ASSETS", "CONVERSION", "CARD BALANCE", "NETWORK"],
  },
  {
    name: "Collateralised spend",
    desc: "The customer keeps the asset and receives spending power against it.",
    ids: ["nexo", "avalanche", "exa", "avici"],
    flow: ["COLLATERAL", "CREDIT LINE", "AUTHORISATION", "NETWORK"],
  },
  {
    name: "Wallet to regulated account",
    desc: "Self-custody remains the crypto entry point, then value moves into regulated card infrastructure.",
    ids: ["safepal", "ledger-cl", "1inch"],
    flow: ["WALLET", "CARD ACCOUNT", "ISSUER", "NETWORK"],
  },
];

function matchesFilter(card: CardProgram, filter: Filter) {
  if (filter === "all") return card.status !== "legacy";
  if (filter === "legacy") return card.status === "legacy";
  if (filter === "Visa" || filter === "Mastercard")
    return card.network.includes(filter) && card.status !== "legacy";
  if (filter === "Consumer" || filter === "Business")
    return (
      (card.customer === filter || card.customer === "Both") &&
      card.status !== "legacy"
    );
  return card.custody === filter && card.status !== "legacy";
}
function brandFor(card: CardProgram): Brand {
  return (
    BRANDS[card.id] ?? [
      card.company,
      "linear-gradient(145deg,#07144f,#173ca2)",
      "#fff",
    ]
  );
}
function BrandMark({ card }: { card: CardProgram }) {
  return (
    <span className="cv-brand-mark">
      <img
        src={`/card-logos/${card.id}.webp`}
        alt=""
        width={96}
        height={96}
        loading="lazy"
      />
      <b>{brandFor(card)[0]}</b>
    </span>
  );
}
function NetworkMark({ network }: { network: string }) {
  if (network.includes("Mastercard"))
    return (
      <span className="cv-mastercard">
        <i />
        <i />
      </span>
    );
  if (network.includes("Visa")) return <span className="cv-visa">VISA</span>;
  return <span className="cv-network-text">{network}</span>;
}
function CardChip() {
  return (
    <span className="cv-chip">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function PaymentCard({
  card,
  compact = false,
}: {
  card: CardProgram;
  compact?: boolean;
}) {
  const [, background, color, accent = color] = brandFor(card);
  return (
    <div
      className={`cv-payment-card ${compact ? "compact" : ""}`}
      style={{ background, color }}
    >
      <div className="cv-card-glow" />
      <div className="cv-card-top">
        <BrandMark card={card} />
        <NetworkMark network={card.network} />
      </div>
      <div className="cv-card-middle">
        <CardChip />
        <span className="cv-contactless">)))</span>
      </div>
      <div className="cv-card-bottom">
        <div>
          <span>{card.physical ? "PHYSICAL" : "VIRTUAL"}</span>
          <b>{card.funding[0] || "CARD"}</b>
        </div>
        <small style={{ color: accent }}>{card.model}</small>
      </div>
    </div>
  );
}
function BlueballsCard({
  network,
  funding,
  model,
  tone,
}: {
  network: BuilderNetwork;
  funding: BuilderFunding;
  model: BuilderModel;
  tone: BuilderTone;
}) {
  return (
    <div
      className="cv-payment-card cv-custom-card"
      style={{
        background: TONES[tone],
        color: tone === "Silver" ? "#07144f" : "#fff",
      }}
    >
      <div className="cv-card-glow" />
      <div className="cv-card-top">
        <span className="cv-blueballs-mark">
          <i />
          <i />
          <i />
          <i />
          <b>Blueballs</b>
        </span>
        <NetworkMark network={network} />
      </div>
      <div className="cv-card-middle">
        <CardChip />
        <span className="cv-contactless">)))</span>
      </div>
      <div className="cv-custom-bottom">
        <div>
          <span>CARDHOLDER</span>
          <b>MOTOKO KUSANAGI</b>
        </div>
        <div>
          <span>FUNDING</span>
          <b>{funding}</b>
          <span>SPEND MODEL</span>
          <b>{model}</b>
        </div>
      </div>
    </div>
  );
}
function matchScore(
  card: CardProgram,
  network: BuilderNetwork,
  funding: BuilderFunding,
  custody: BuilderCustody,
  model: BuilderModel,
) {
  let s = 0;
  if (card.network.includes(network)) s += 30;
  if (
    card.funding.some((v) =>
      v
        .toLowerCase()
        .includes(funding.toLowerCase().replace("multi-asset", "stablecoin")),
    )
  )
    s += 25;
  if (card.custody === custody) s += 25;
  const words = model.toLowerCase().split(/\s+/);
  if (
    words.some(
      (w) =>
        card.spendModel.toLowerCase().includes(w) ||
        card.model.toLowerCase().includes(w),
    )
  )
    s += 20;
  return s;
}

function Drawer({
  card,
  selected,
  onClose,
  onCompare,
}: {
  card: CardProgram;
  selected: boolean;
  onClose: () => void;
  onCompare: () => void;
}) {
  return (
    <div className="cv-drawer-backdrop" onMouseDown={onClose}>
      <aside className="cv-drawer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="cv-drawer-top">
          <PaymentCard card={card} />
          <button onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="cv-drawer-title">
          <BrandMark card={card} />
          <h2>{card.name}</h2>
          <p>
            {card.network} · {card.type} · {card.custody}
          </p>
        </div>
        <section>
          <span>HOW IT WORKS</span>
          <h3>{card.model}</h3>
          <p>{card.note}</p>
          <div className="cv-flow">
            <b>{card.wallets}</b>
            <i>→</i>
            <b>{card.spendModel}</b>
            <i>→</i>
            <b>{card.partners[0] || "Issuer / programme"}</b>
            <i>→</i>
            <b>{card.network}</b>
            <i>→</i>
            <b>Merchant</b>
          </div>
        </section>
        <section>
          <span>CUSTOMER OFFER</span>
          <div className="cv-fact-grid">
            <div>
              <small>Funding</small>
              <b>{card.funding.join(" · ")}</b>
            </div>
            <div>
              <small>Chains</small>
              <b>{card.chains.join(" · ")}</b>
            </div>
            <div>
              <small>Fees / FX</small>
              <b>{card.fees}</b>
            </div>
            <div>
              <small>Rewards</small>
              <b>{card.rewards}</b>
            </div>
            <div>
              <small>Markets</small>
              <b>{card.geography}</b>
            </div>
            <div>
              <small>Known stack</small>
              <b>{card.partners.join(" → ") || "Not publicly disclosed"}</b>
            </div>
          </div>
        </section>
        <section>
          <span>RESEARCH PROVENANCE</span>
          <div className="cv-fact-grid">
            <div>
              <small>As of</small>
              <b>{card.asOf}</b>
            </div>
            <div>
              <small>Jurisdiction</small>
              <b>{card.jurisdiction}</b>
            </div>
            <div>
              <small>Confidence</small>
              <b>{card.confidence.toUpperCase()}</b>
            </div>
            <div>
              <small>Source</small>
              <b>
                <a href={card.sourceUrl} target="_blank" rel="noreferrer">
                  First-party page ↗
                </a>
              </b>
            </div>
          </div>
          {card.profileUrl && (
            <p className="cv-disclosure">
              Fees, rewards and dates come from{" "}
              <a href={card.profileUrl} target="_blank" rel="noopener">
                NextCurrency&rsquo;s {card.name} profile ↗
              </a>
              , which is run by the same team as Blueballs.
            </p>
          )}
          <p className="cv-disclosure">
            Research only. A listing or source link does not mean Blueballs is
            connected to, endorsed by, or partnered with this programme.
          </p>
        </section>
        <div className="cv-drawer-actions">
          <button onClick={onCompare}>
            {selected ? "Remove from comparison" : "Add to comparison"}
          </button>
          <button className="secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}

export default function CardsVisualPage({ onNavigate }: Props) {
  const [network, setNetwork] = useState<BuilderNetwork>("Visa"),
    [funding, setFunding] = useState<BuilderFunding>("USDC"),
    [custody, setCustody] = useState<BuilderCustody>("Self-custodial"),
    [model, setModel] = useState<BuilderModel>("JIT spend"),
    [tone, setTone] = useState<BuilderTone>("Blueballs navy"),
    [filter, setFilter] = useState<Filter>("all"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [detail, setDetail] = useState<CardProgram | null>(null);
  const current = useMemo(
    () => CARD_PROGRAMS.filter((c) => c.status !== "legacy"),
    [],
  );
  const closest = useMemo(
    () =>
      [...current]
        .sort(
          (a, b) =>
            matchScore(b, network, funding, custody, model) -
            matchScore(a, network, funding, custody, model),
        )
        .slice(0, 3),
    [current, network, funding, custody, model],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CARD_PROGRAMS.filter((c) => matchesFilter(c, filter)).filter(
      (c) =>
        !q ||
        [
          c.name,
          c.company,
          c.network,
          c.custody,
          c.model,
          c.spendModel,
          c.geography,
          ...c.funding,
          ...c.partners,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q),
    );
  }, [filter, query]);
  const batch = useBatch(filtered, 8, `${filter} ${query}`);
  const compared = selected
    .map((id) => CARD_PROGRAMS.find((c) => c.id === id))
    .filter((c): c is CardProgram => Boolean(c));
  const toggle = (id: string) =>
    setSelected((items) =>
      items.includes(id)
        ? items.filter((x) => x !== id)
        : items.length < 4
          ? [...items, id]
          : items,
    );
  return (
    <div className="cards-visual-page">
      <aside className="cv-research-banner">
        <strong>RESEARCH DIRECTORY · NOT CONNECTED</strong>
        <span>
          Sources are linked per programme with an as-of date, jurisdiction and
          confidence label. This is not the Blueballs Cards API, and no listing
          implies a partnership.
        </span>
      </aside>
      <section className="cv-hero" id="card-builder">
        <div className="cv-builder">
          <div className="cv-builder-card">
            <BlueballsCard
              network={network}
              funding={funding}
              model={model}
              tone={tone}
            />
          </div>
          <div className="cv-builder-controls">
            <label>
              <span>NETWORK</span>
              <select
                value={network}
                onChange={(e) => setNetwork(e.target.value as BuilderNetwork)}
              >
                <option>Visa</option>
                <option>Mastercard</option>
              </select>
            </label>
            <label>
              <span>FUNDING</span>
              <select
                value={funding}
                onChange={(e) => setFunding(e.target.value as BuilderFunding)}
              >
                <option>USDC</option>
                <option>USDT</option>
                <option>Fiat</option>
                <option>Multi-asset</option>
              </select>
            </label>
            <label>
              <span>CUSTODY</span>
              <select
                value={custody}
                onChange={(e) => setCustody(e.target.value as BuilderCustody)}
              >
                <option>Self-custodial</option>
                <option>Custodial</option>
                <option>Hybrid</option>
              </select>
            </label>
            <label>
              <span>SPEND MODEL</span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as BuilderModel)}
              >
                <option>JIT spend</option>
                <option>Pre-funded</option>
                <option>Collateralised</option>
                <option>Earn until spend</option>
              </select>
            </label>
            <label>
              <span>CARD TONE</span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as BuilderTone)}
              >
                {Object.keys(TONES).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="cv-closest">
            <span>CLOSEST MATCHES IN MARKET</span>
            <div>
              {closest.map((card) => (
                <button key={card.id} onClick={() => setDetail(card)}>
                  <BrandMark card={card} />
                  <small>
                    {matchScore(card, network, funding, custody, model)}% match
                  </small>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="cv-market" id="card-market">
        <div className="cv-section-head">
          <div>
            <span className="cv-eyebrow">MARKET</span>
            <h2>See how the market built theirs.</h2>
            <p>
              Every programme is shown as a card first. Corporate colours and
              brand marks identify the product; click any card to inspect
              custody, funding, fees and the known infrastructure underneath.
            </p>
          </div>
          <label className="cv-search">
            <span>SEARCH</span>
            <input
              value={query}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setQuery(e.target.value)
              }
              placeholder="Card, brand, stablecoin, model or region…"
            />
          </label>
        </div>
        <div className="cv-filter-row">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              className={filter === item.id ? "active" : ""}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
              <span>
                {CARD_PROGRAMS.filter((c) => matchesFilter(c, item.id)).length}
              </span>
            </button>
          ))}
        </div>
        <div className="cv-card-wall">
          {batch.shown.map((card) => (
            <article
              className={`cv-market-tile ${card.status === "legacy" ? "legacy" : ""}`}
              key={card.id}
            >
              <button className="cv-art-button" onClick={() => setDetail(card)}>
                <PaymentCard card={card} />
              </button>
              <div className="cv-tile-meta">
                <div>
                  <span>{card.name}</span>
                </div>
                <button
                  className={selected.includes(card.id) ? "selected" : ""}
                  onClick={() => toggle(card.id)}
                >
                  {selected.includes(card.id) ? "✓" : "+"}
                </button>
              </div>
              <div className="cv-tags">
                <span>{card.network}</span>
                <span>{card.custody}</span>
                <span>{card.funding[0] || "Not disclosed"}</span>
              </div>
            </article>
          ))}
          <button
            className="cv-own"
            style={
              {
                "--of4": 4 - (batch.shown.length % 4),
                "--of3": 3 - (batch.shown.length % 3),
              } as CSSProperties
            }
            onClick={() => onNavigate("/sandbox")}
          >
            <b>Your card goes here</b>
            <span>Design it in the sandbox</span>
          </button>
        </div>
        <ShowMore left={batch.left} label="cards" onMore={batch.more} />
      </section>
      <PartnerCards onNavigate={onNavigate} />
      <section className="cv-patterns" id="card-patterns">
        <div className="cv-section-head solo">
          <div>
            <span className="cv-eyebrow">ARCHITECTURES</span>
            <h2>Five common ways card programmes are assembled.</h2>
            <p>
              The card face changes. The operating model underneath usually
              falls into a small number of patterns.
            </p>
          </div>
        </div>
        <div className="cv-pattern-grid">
          {PATTERNS.map((p, i) => (
            <article key={p.name}>
              <span>0{i + 1}</span>
              <h3>{p.name}</h3>
              <p>{p.desc}</p>
              <div className="cv-pattern-flow">
                {p.flow.map((step, j) => (
                  <span key={step}>
                    {j > 0 && <i>→</i>}
                    <b>{step}</b>
                  </span>
                ))}
              </div>
              <div className="cv-pattern-brands">
                {p.ids.map((id) => {
                  const card = CARD_PROGRAMS.find((c) => c.id === id);
                  return card ? (
                    <button
                      key={id}
                      onClick={() => setDetail(card)}
                      aria-label={card.name}
                      title={card.name}
                    >
                      <BrandMark card={card} />
                    </button>
                  ) : null;
                })}
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="cv-stack">
        <div>
          <span className="cv-eyebrow">WHAT YOU NEED</span>
          <h2>From wallet or account to merchant.</h2>
          <p>
            Blueballs supplies the product, ledger and policy primitives. A
            production card still needs the programme, issuer/processor and
            network relationships required for the target market.
          </p>
        </div>
        <div className="cv-stack-flow">
          <span>
            <i>01</i>
            <b>Customer wallet / account</b>
          </span>
          <em>→</em>
          <span>
            <i>02</i>
            <b>Programme manager</b>
          </span>
          <em>→</em>
          <span>
            <i>03</i>
            <b>Issuer / processor</b>
          </span>
          <em>→</em>
          <span>
            <i>04</i>
            <b>Visa / Mastercard</b>
          </span>
          <em>→</em>
          <span>
            <i>05</i>
            <b>Merchant</b>
          </span>
        </div>
      </section>
      {compared.length > 0 && (
        <div className="cv-compare">
          <div>
            <span>COMPARE</span>
            <b>{compared.map((c) => c.name).join(" · ")}</b>
          </div>
          <button onClick={() => setSelected([])}>Clear</button>
        </div>
      )}
      {detail && (
        <Drawer
          card={detail}
          selected={selected.includes(detail.id)}
          onClose={() => setDetail(null)}
          onCompare={() => toggle(detail.id)}
        />
      )}{" "}
    </div>
  );
}
