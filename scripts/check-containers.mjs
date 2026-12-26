#!/usr/bin/env node
/**
 * Build both reference images, prove the FX image starts and answers, then scan
 * both for known HIGH and CRITICAL vulnerabilities that have a fix.
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const TRIVY = "aquasec/trivy:0.66.0";
const images = [
  ["blueballs/reference:security", "Dockerfile.reference"],
  ["blueballs/fx:security", "apps/fx-node/Dockerfile"],
];

function docker(...args) {
  const { status } = spawnSync("docker", args, {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    stdio: "inherit",
  });
  if (status !== 0) process.exit(status || 1);
}

for (const [tag, file] of images)
  docker("build", "--pull=false", "-f", file, "-t", tag, ".");

const startAndAnswer = `
  await import("./src/cli.js");
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await fetch("http://127.0.0.1:8788/health").catch(() => null);
    if (response?.ok) process.exit(0);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  console.error("The FX image did not answer /health.");
  process.exit(1);
`;
docker(
  "run",
  "--rm",
  "-e",
  "FX_NODE_API_KEY=bb_test_container_check",
  "blueballs/fx:security",
  "node",
  "--input-type=module",
  "-e",
  startAndAnswer,
);

for (const [tag] of images)
  docker(
    "run",
    "--rm",
    "-v",
    "/var/run/docker.sock:/var/run/docker.sock",
    TRIVY,
    "image",
    "--exit-code",
    "1",
    "--severity",
    "HIGH,CRITICAL",
    "--ignore-unfixed",
    tag,
  );
