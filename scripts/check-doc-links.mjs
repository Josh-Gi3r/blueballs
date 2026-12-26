/** Every relative link resolves, and every document is reachable from the README. */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const { stdout } = spawnSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"],
  { encoding: "utf8" },
);
// GitHub reads these directly, or they instruct tools instead of readers.
const standalone = (file) =>
  file.startsWith(".github/") || file === "AGENTS.md";
const documents = stdout
  .split("\n")
  .filter((file) => file && existsSync(file) && !standalone(file));

const anchors = (text) =>
  [...text.matchAll(/^#{1,6} (.+)$/gm)].map(([, heading]) =>
    heading
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_\- ]/gu, "")
      .trim()
      .replaceAll(" ", "-"),
  );

const failures = [];
const links = new Map();
for (const file of documents) {
  const targets = [];
  const text = readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "");
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/.test(link)) continue;
    const [path, anchor] = link.split("#");
    let target = path ? normalize(join(dirname(file), path)) : file;
    if (!existsSync(target)) {
      failures.push(`${file} links to missing ${link}`);
      continue;
    }
    if (statSync(target).isDirectory()) target = join(target, "README.md");
    if (
      anchor &&
      target.endsWith(".md") &&
      !anchors(readFileSync(target, "utf8")).includes(anchor)
    )
      failures.push(`${file} links to missing heading ${link}`);
    targets.push(target);
  }
  links.set(file, targets);
}

const reached = new Set(["README.md"]);
for (const file of reached)
  for (const target of links.get(file) ?? []) reached.add(target);
for (const file of documents)
  if (!reached.has(file)) failures.push(`${file} is not linked from any page`);

if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(`${documents.length} documents are linked and reachable`);
