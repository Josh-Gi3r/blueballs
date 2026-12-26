#!/usr/bin/env node
/** Copy card facts from NextCurrency, which maintains them for both sites.
 * Usage: node scripts/sync-card-facts.mjs [address or file] */
import { readFile, writeFile } from "node:fs/promises";

const source =
  process.argv[2] ?? "https://nextcurrency.news/cards/catalogue.json";
const target = new URL("../src/cards/nextcurrency-facts.json", import.meta.url);

async function load() {
  if (!source.startsWith("http"))
    return JSON.parse(await readFile(source, "utf8"));
  const response = await fetch(source, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`${source} answered ${response.status}`);
  return response.json();
}

const FIELDS = [
  "slug",
  "name",
  "website",
  "summary",
  "fees",
  "rewards",
  "checked",
  "profile",
];
const { cards } = await load();
if (!Array.isArray(cards) || cards.length === 0)
  throw new Error("the catalogue has no cards");
for (const card of cards) {
  for (const field of FIELDS)
    if (typeof card[field] !== "string" || !card[field])
      throw new Error(`${card.slug}: ${field} is missing`);
  for (const field of ["website", "profile"])
    if (new URL(card[field]).protocol !== "https:")
      throw new Error(`${card.slug}: ${field} must be an https address`);
}
const facts = cards.map((card) =>
  Object.fromEntries([...FIELDS, "closes"].map((f) => [f, card[f] ?? null])),
);
await writeFile(target, `${JSON.stringify(facts, null, 2)}\n`);
console.log(`card facts: ${facts.length} cards copied from ${source}`);
