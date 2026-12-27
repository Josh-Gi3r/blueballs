import { useEffect, useState, type ReactNode } from "react";
import { BrandLockup } from "./Brand";
import { usePath } from "./router";
import { NAV } from "./site-links.js";
import SiteFooter, { SERVED } from "./SiteFooter";
import "./canonical-header.css";

const CANONICAL_PUBLIC_NAV = NAV as [string, string][];

export const FULL_PUBLIC_HEADER_PATHS = new Set([
  "/home",
  "/products",
  "/fx",
  "/fx/check",
  "/developers",
  "/cards",
  "/ecosystem",
  "/blueprint",
  "/proof",
  "/partners",
  "/contact",
]);

/** The logo, links and menu button. The sandbox shows it on small screens. */
export function HeaderBar({ action }: { action?: ReactNode }) {
  const [path, navigate] = usePath();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [path]);

  const go = (destination: string) => {
    setMobileOpen(false);
    if (SERVED.has(destination)) window.location.assign(destination);
    else navigate(destination);
  };

  return (
    <div className="bb-canonical-header-wrap">
      <header
        className="bb-canonical-header"
        aria-label="Blueballs primary navigation"
      >
        <button
          className="bb-canonical-brand"
          type="button"
          onClick={() => go("/home")}
          aria-label="Blueballs home"
        >
          <BrandLockup linked={false} />
        </button>

        <nav className="bb-canonical-nav" aria-label="Primary navigation">
          {CANONICAL_PUBLIC_NAV.map(([label, destination]) => (
            <button
              key={destination}
              type="button"
              aria-current={path === destination ? "page" : undefined}
              onClick={() => go(destination)}
            >
              {label}
            </button>
          ))}
        </nav>

        <button
          className="bb-canonical-cta"
          type="button"
          onClick={() => go("/sandbox")}
        >
          Try the sandbox
        </button>

        {action}

        <button
          className="bb-canonical-menu-button"
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="bb-canonical-mobile-nav"
          aria-label={
            mobileOpen ? "Close navigation menu" : "Open navigation menu"
          }
          onClick={() => setMobileOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        {mobileOpen && (
          <nav
            id="bb-canonical-mobile-nav"
            className="bb-canonical-mobile-nav"
            aria-label="Mobile primary navigation"
          >
            {CANONICAL_PUBLIC_NAV.map(([label, destination]) => (
              <button
                key={destination}
                type="button"
                aria-current={path === destination ? "page" : undefined}
                onClick={() => go(destination)}
              >
                {label}
              </button>
            ))}
            <button
              className="bb-canonical-mobile-cta"
              type="button"
              onClick={() => go("/sandbox")}
            >
              Try the sandbox
            </button>
          </nav>
        )}
      </header>
    </div>
  );
}

export default function CanonicalHeader({ children }: { children: ReactNode }) {
  const [path, navigate] = usePath();
  const showHeader =
    FULL_PUBLIC_HEADER_PATHS.has(path) || path.startsWith("/partners/");
  const routeClass = path === "/contact" ? " bb-canonical-frame--contact" : "";

  return (
    <div
      className={`bb-canonical-frame${showHeader ? " bb-canonical-frame--full" : ""}${routeClass}`}
    >
      {showHeader && <HeaderBar />}

      <div className="bb-canonical-content">{children}</div>
      {showHeader && path !== "/home" && <SiteFooter onNavigate={navigate} />}
    </div>
  );
}
