/** Static guard for files and commands required by the reference container. */
import { readFileSync } from "node:fs";

const dockerfile = readFileSync("Dockerfile.reference", "utf8");
const compose = readFileSync("compose.reference.yml", "utf8");
const fxDockerfile = readFileSync("apps/fx-node/Dockerfile", "utf8");
const failures = [];

for (const directory of [
  "apps",
  "packages",
  "scripts",
  "spec",
  "src",
  "public",
  "workers",
]) {
  if (!dockerfile.includes(`COPY ${directory} ./${directory}`)) {
    failures.push(`Dockerfile.reference does not copy ${directory}/`);
  }
}
for (const [file, text] of [
  ["Dockerfile.reference", dockerfile],
  ["apps/fx-node/Dockerfile", fxDockerfile],
]) {
  if (text.match(/^USER .+$/gm)?.at(-1) !== "USER node")
    failures.push(`${file} must not run as root`);
}
if (/^\s+- "\d+:\d+"$/m.test(compose))
  failures.push(
    "compose.reference.yml publishes a port, with its shared test key, beyond this computer",
  );
for (const command of [
  'command: ["node", "apps/fx-node/src/cli.js"]',
  'command: ["node", "apps/api/src/server.js"]',
  'command: ["node", "node_modules/vite/bin/vite.js", "--host", "0.0.0.0", "--port", "5280"]',
]) {
  if (!compose.includes(command))
    failures.push(`compose.reference.yml omits ${command}`);
}
if (
  !compose.includes("Dockerfile.reference") ||
  !compose.includes("condition: service_healthy")
) {
  failures.push(
    "reference Compose does not build the pinned image or gate the site on healthy APIs",
  );
}

if (failures.length) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(
  "reference image contract: API, FX, site and public assets are packaged; service health ordering is explicit",
);
