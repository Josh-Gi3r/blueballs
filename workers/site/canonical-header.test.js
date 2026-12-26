import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FOOTER, NAV } from "../../src/site-links.js";
import { guideDocument } from "./guides.js";

const header = readFileSync(
  new URL("../../src/CanonicalHeader.tsx", import.meta.url),
  "utf8",
);
const css = readFileSync(
  new URL("../../src/canonical-header.css", import.meta.url),
  "utf8",
);
const worker = readFileSync(new URL("./index.js", import.meta.url), "utf8");
const KNOWN_PAGES = [
  ...worker
    .match(/const KNOWN_PAGES = new Set\(\[([\s\S]*?)\]\)/)[1]
    .matchAll(/"([^"]+)"/g),
].map((match) => match[1]);
const main = readFileSync(
  new URL("../../src/main.tsx", import.meta.url),
  "utf8",
);

test("every page a visitor can open is one click from the menu or footer", () => {
  const offered = new Set(
    [...NAV, ...FOOTER.flatMap(([, links]) => links)].map(([, href]) => href),
  );
  assert.ok(KNOWN_PAGES.length > 5);
  for (const path of KNOWN_PAGES)
    if (path !== "/") assert.ok(offered.has(path), `${path} has no link`);
  assert.ok(offered.has("/guides"));
  assert.match(header, /onClick=\{\(\) => go\("\/sandbox"\)\}/);
});

test("the guides carry the same menu and footer as the rest of the site", () => {
  const html = guideDocument("/guides");
  for (const [label, href] of [...NAV, ...FOOTER.flatMap(([, links]) => links)])
    assert.ok(html.includes(`<a href="${href}"`), `${label} is missing`);
});

test("full product shells use the canonical header while the sandbox keeps its own", () => {
  for (const path of [
    "/home",
    "/products",
    "/fx",
    "/fx/check",
    "/developers",
    "/cards",
    "/ecosystem",
    "/blueprint",
    "/proof",
    "/contact",
  ]) {
    assert.match(header, new RegExp(`"${path.replaceAll("/", "\\/")}"`));
  }

  const fullSet =
    header.match(
      /FULL_PUBLIC_HEADER_PATHS = new Set\(\[([\s\S]*?)\]\);/,
    )?.[1] ?? "";
  assert.doesNotMatch(fullSet, /"\/sandbox"/);
});

test("legacy full headers are removed from layout under the canonical frame", () => {
  assert.match(css, /\.bb-canonical-frame--full[\s\S]*\.bb-site-header/);
  assert.match(css, /\.bb-canonical-frame--full[\s\S]*\.proof-header/);
  assert.match(
    css,
    /\.bb-canonical-frame--contact \.bb-canonical-content > div > div > header/,
  );
});

test("desktop nav never wraps and mobile takeover happens at a deliberate breakpoint", () => {
  assert.match(css, /\.bb-canonical-nav \{[\s\S]*white-space: nowrap;/);
  assert.match(
    css,
    /@media \(max-width: 1280px\) \{\s*\.bb-canonical-header \{\s*flex-wrap: wrap;/,
    "the open menu must drop below the logo, not run off the screen",
  );
  assert.match(
    css,
    /\.bb-canonical-nav,[\s\S]*\.bb-canonical-cta \{[\s\S]*display: none;/,
  );
  assert.match(
    css,
    /\.bb-canonical-menu-button \{[\s\S]*display: inline-flex;/,
  );
});

test("the application root owns the canonical header exactly once", () => {
  assert.match(main, /import CanonicalHeader from "\.\/CanonicalHeader"/);
  assert.match(
    main,
    /<CanonicalHeader>[\s\S]*<SiteRoot \/>[\s\S]*<\/CanonicalHeader>/,
  );
});
