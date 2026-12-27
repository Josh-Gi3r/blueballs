import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import partners from "../../src/partners/companies.json" with { type: "json" };
import { FOOTER } from "../../src/site-links.js";
import { PUBLIC_PATHS, pageMetadata, sitemapXml } from "./crawler-pages.js";
import { socialImageForPath } from "./social-cards.js";

test("every partner is complete and has its logo and share picture", () => {
  assert.equal(new Set(partners.map(({ slug }) => slug)).size, partners.length);
  for (const partner of partners) {
    const { slug, name, what, where, url, colour, ink, width, height } =
      partner;
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    for (const text of [name, what, where]) {
      assert.ok(text, `${slug} is missing its words`);
      assert.doesNotMatch(text, /[<>"&]/, `${slug} would break the page`);
    }
    assert.match(url, /^https:\/\/[^\s"<>]+$/);
    assert.match(colour, /^#[0-9A-Fa-f]{6}$/);
    assert.match(ink, /^(?:light|dark)$/);
    assert.ok(width > 0 && height > 0);
    for (const file of [
      `partner-logos/${slug}.webp`,
      `partner-share/${slug}.png`,
    ])
      assert.ok(
        existsSync(new URL(`../../public/${file}`, import.meta.url)),
        `${file} is missing`,
      );
    assert.equal(
      pageMetadata(`/partners/${slug}`).title,
      `Blueballs and ${name}`,
    );
    assert.equal(
      socialImageForPath(`/partners/${slug}`),
      `https://blueballs.tech/partner-share/${slug}.png`,
    );
  }
});

test("partners are public only once a company has agreed", () => {
  const live = partners.length > 0;
  assert.equal(PUBLIC_PATHS.includes("/partners"), live);
  assert.equal(sitemapXml().includes("/partners"), live);
  assert.equal(
    FOOTER.some(([, links]) => links.some(([, href]) => href === "/partners")),
    live,
  );
});
