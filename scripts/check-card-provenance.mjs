#!/usr/bin/env node
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { CARD_PROGRAMS } from "../src/cards/data.ts";
import facts from "../src/cards/nextcurrency-facts.json" with { type: "json" };

assert.equal(
  CARD_PROGRAMS.length,
  41,
  "card programme count changed; review provenance intentionally",
);
assert.equal(
  new Set(CARD_PROGRAMS.map(({ id }) => id)).size,
  CARD_PROGRAMS.length,
  "card programme IDs must be unique",
);
for (const { id, sourceUrl, asOf, jurisdiction, confidence } of CARD_PROGRAMS) {
  assert.ok(
    existsSync(new URL(`../public/card-logos/${id}.webp`, import.meta.url)),
    `${id}: logo is missing`,
  );
  assert.match(sourceUrl, /^https:\/\//, `${id}: sourceUrl must be HTTPS`);
  assert.match(asOf, /^\d{4}-\d{2}-\d{2}$/, `${id}: asOf must be YYYY-MM-DD`);
  assert.ok(jurisdiction.trim(), `${id}: jurisdiction is required`);
  assert.match(
    confidence,
    /^(?:high|medium|low)$/,
    `${id}: confidence is required`,
  );
}
const today = new Date().toISOString().slice(0, 10);
for (const { slug, closes } of facts) {
  const listed = CARD_PROGRAMS.find(({ profileUrl }) =>
    profileUrl?.endsWith(`/${slug}`),
  );
  if (listed && closes && closes <= today)
    assert.equal(listed.status, "legacy", `${slug} has closed`);
}
console.log(
  `card provenance: ${CARD_PROGRAMS.length}/${CARD_PROGRAMS.length} programmes have source, date, jurisdiction and confidence`,
);
