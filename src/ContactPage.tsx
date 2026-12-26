import { BrandLockup } from "./Brand";

const MONO = "'IBM Plex Mono', monospace";
const REPO = "https://github.com/Josh-Gi3r/blueballs";
const ISSUE = `${REPO}/issues/new?template=`;

type ContactPageProps = { onNavigate: (path: string) => void };

const paths = [
  {
    eyebrow: "DESIGN PARTNER",
    title: "Design a financial product with Blueballs.",
    body: "For founders, institutions and product teams defining a new bank, stablecoin product, money-movement experience or institution-owned FX market.",
    action: "Start a design-partner brief",
    href: `${ISSUE}design_partner.yml`,
  },
  {
    eyebrow: "IMPLEMENTATION",
    title: "Turn the open-source stack into your stack.",
    body: "For teams that want help with architecture, provider adapters, ledger integration, deployment, operating design or production hardening.",
    action: "Discuss an implementation",
    href: `${ISSUE}implementation.yml`,
  },
  {
    eyebrow: "PROVIDERS",
    title: "Connect infrastructure to Blueballs.",
    body: "For banks, issuers, card platforms, KYC providers, custodians, payment rails, stablecoin infrastructure, liquidity venues and other financial providers.",
    action: "Open a provider brief",
    href: `${ISSUE}provider.yml`,
  },
  {
    eyebrow: "OPEN SOURCE",
    title: "Fork it. Extend it. Ship something new.",
    body: "Blueballs is MIT licensed. You do not need permission to use the code. Contributions, product ideas, adapters and new financial primitives are welcome.",
    action: "Build on GitHub",
    href: REPO,
  },
] as const;

export default function ContactPage({ onNavigate }: ContactPageProps) {
  const nav = [
    ["Home", "/home"],
    ["Products", "/products"],
    ["Stablecoin FX", "/fx"],
    ["Cards", "/cards"],
    ["Providers", "/ecosystem"],
    ["Developers", "/developers"],
  ] as const;

  return (
    <div
      style={{
        background: "#e6ecfa",
        color: "#07144F",
        fontFamily: "Archivo, system-ui, sans-serif",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 1360,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            padding: "12px 20px",
            background: "#fff",
            border: "1px solid #d5def2",
            borderRadius: 14,
          }}
        >
          <button
            type="button"
            onClick={() => onNavigate("/home")}
            style={{
              border: 0,
              background: "transparent",
              padding: 0,
              cursor: "pointer",
              color: "#07144F",
              marginRight: "auto",
            }}
          >
            <BrandLockup linked={false} />
          </button>
          <nav style={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
            {nav.map(([label, path]) => (
              <button
                key={path}
                type="button"
                onClick={() => onNavigate(path)}
                style={{
                  border: 0,
                  background: "transparent",
                  color: "#5B6376",
                  padding: "9px 11px",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => onNavigate("/sandbox")}
            style={{
              border: "1px solid #07144F",
              borderRadius: 10,
              background: "#07144F",
              color: "#fff",
              padding: "10px 16px",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Try the sandbox
          </button>
        </header>

        <main style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 14,
            }}
          >
            {paths.map((item) => (
              <article
                key={item.eyebrow}
                style={{
                  minHeight: 280,
                  background: "#fff",
                  borderRadius: 28,
                  padding: 26,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: 13,
                    letterSpacing: "0.02em",
                    color: "#0647E8",
                  }}
                >
                  {item.eyebrow}
                </div>
                <h2
                  style={{
                    margin: "15px 0 12px",
                    fontSize: 24,
                    lineHeight: 1.12,
                    letterSpacing: "-.035em",
                  }}
                >
                  {item.title}
                </h2>
                <p
                  style={{
                    margin: 0,
                    color: "#5B6376",
                    fontSize: 14.5,
                    lineHeight: 1.6,
                  }}
                >
                  {item.body}
                </p>
                <a
                  href={item.href}
                  style={{
                    marginTop: "auto",
                    paddingTop: 24,
                    color: "#0647E8",
                    textDecoration: "none",
                    fontFamily: MONO,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {item.action} →
                </a>
              </article>
            ))}
          </section>

          <section
            style={{
              background: "#fff",
              borderRadius: 28,
              padding: "30px clamp(24px, 5vw, 52px)",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: 28,
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 13,
                  letterSpacing: "0.02em",
                  color: "#7A8296",
                }}
              >
                OPEN SOURCE FIRST
              </div>
              <h2 style={{ margin: "12px 0 8px", fontSize: 28 }}>
                You never need permission to fork Blueballs.
              </h2>
              <p style={{ margin: 0, color: "#5B6376", lineHeight: 1.65 }}>
                The commercial path is for teams that want Blueballs involved in
                product design, integration, deployment, provider composition or
                operating architecture. The MIT-licensed core stays open.
              </p>
            </div>
            <div>
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: 13,
                  letterSpacing: "0.02em",
                  color: "#7A8296",
                }}
              >
                PUBLIC INTAKE
              </div>
              <h2 style={{ margin: "12px 0 8px", fontSize: 28 }}>
                Start in public. Move sensitive work off the issue.
              </h2>
              <p style={{ margin: 0, color: "#5B6376", lineHeight: 1.65 }}>
                The GitHub forms are for a non-confidential first brief. Never
                post credentials, customer data, security details or private
                commercial terms in a public issue.
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
