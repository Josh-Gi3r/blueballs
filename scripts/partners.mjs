#!/usr/bin/env node
/** Add or remove a partner. Add one only once the company has agreed.
 * Usage: node scripts/partners.mjs add <folder> <slug...|--all>
 *        node scripts/partners.mjs remove <slug...>
 * The folder holds companies.json, logos/<slug>.webp and share/<slug>.png. */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const list = join(root, "src/partners/companies.json");
const FILES = [
  ["logos", "partner-logos", "webp"],
  ["share", "partner-share", "png"],
];
const read = async (file) => JSON.parse(await readFile(file, "utf8"));

const [action, ...rest] = process.argv.slice(2);
let partners = await read(list);

if (action === "add" && rest.length > 1) {
  const [folder, ...slugs] = rest;
  const known = await read(join(folder, "companies.json"));
  const wanted = slugs.includes("--all") ? known.map((c) => c.slug) : slugs;
  for (const slug of wanted) {
    const company = known.find((entry) => entry.slug === slug);
    if (!company) throw new Error(`${slug} is not in ${folder}`);
    for (const [from, to, type] of FILES) {
      await mkdir(join(root, "public", to), { recursive: true });
      await copyFile(
        join(folder, from, `${slug}.${type}`),
        join(root, "public", to, `${slug}.${type}`),
      );
    }
    partners = [...partners.filter((entry) => entry.slug !== slug), company];
  }
} else if (action === "remove" && rest.length) {
  for (const slug of rest) {
    if (!partners.some((entry) => entry.slug === slug))
      throw new Error(`${slug} is not a partner`);
    partners = partners.filter((entry) => entry.slug !== slug);
    for (const [, to, type] of FILES)
      await rm(join(root, "public", to, `${slug}.${type}`), { force: true });
  }
} else {
  throw new Error("Use: add <folder> <slug...|--all>, or remove <slug...>");
}
await writeFile(list, `${JSON.stringify(partners, null, 2)}\n`);
console.log(`${partners.length} partners on the site`);
