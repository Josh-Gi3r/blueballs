import type { MouseEvent } from "react";
import { BrandLockup } from "./Brand";
import { FOOTER } from "./site-links.js";
import "./site-footer.css";

/** Files and pages the browser loads itself, outside the app's router. */
export const SERVED = new Set(["/guides", "/openapi.yaml"]);

export default function SiteFooter({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const follow = (event: MouseEvent, href: string) => {
    if (!href.startsWith("/") || SERVED.has(href)) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    onNavigate(href);
    window.scrollTo(0, 0);
  };
  return (
    <footer className="bb-foot">
      <div className="bb-foot-in">
        <div>
          <BrandLockup inverse linked={false} />
          <p>MIT-licensed software for building financial products.</p>
        </div>
        {(FOOTER as [string, [string, string][]][]).map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(([label, href]) => (
              <a
                key={href}
                href={href}
                onClick={(event) => follow(event, href)}
              >
                {label}
              </a>
            ))}
          </nav>
        ))}
      </div>
    </footer>
  );
}
