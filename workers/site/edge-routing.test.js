import assert from "node:assert/strict";
import { OPENAPI_YAML as FX_OPENAPI_YAML } from "../../apps/fx-node/src/openapi.generated.js";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FAMILIES } from "../../src/endpoints.ts";
import {
  FX_NODE_PATH_PREFIXES,
  FX_NODE_PRIVATE_PATH_PREFIXES,
  runtimeForPath,
} from "../../spec/runtime-ownership.mjs";

function concretePath(path) {
  return path.replace(/:[A-Za-z_][A-Za-z0-9_]*/g, "test");
}

const edgeSource = readFileSync(new URL("./index.js", import.meta.url), "utf8");

test("all 181 catalogued /v2 operations have one production edge runtime owner", () => {
  const endpoints = FAMILIES.flatMap((family) => family.endpoints);
  assert.equal(
    endpoints.length,
    181,
    "edge proof must track the complete catalogue",
  );

  const seen = new Set();
  const runtimeCounts = { banking: 0, fx: 0 };
  for (const endpoint of endpoints) {
    const path = concretePath(endpoint.path);
    const runtime = runtimeForPath(path);
    assert.ok(
      runtime === "banking" || runtime === "fx",
      `${endpoint.verb} ${endpoint.path} has no public API runtime owner`,
    );
    runtimeCounts[runtime] += 1;
    seen.add(`${endpoint.verb} ${endpoint.path}`);
  }

  assert.equal(seen.size, 181);
  assert.ok(runtimeCounts.banking > 0);
  assert.ok(runtimeCounts.fx > 0);
});

test("the production Site Worker consumes the shared ownership contract directly", () => {
  assert.match(
    edgeSource,
    /import\s*\{\s*runtimeForPath\s*\}\s*from\s*["']\.\.\/\.\.\/spec\/runtime-ownership\.mjs["']/,
  );
  assert.match(
    edgeSource,
    /runtimeForPath\(url\.pathname, url\.searchParams\)\s*===\s*["']fx["']/,
  );
  assert.match(
    edgeSource,
    /env\.FX\.fetch\(internalRequest\(target,\s*\{\}\)\)/,
  );
  assert.match(
    edgeSource,
    /env\.API\.fetch\(internalRequest\(request,\s*\{\}\)\)/,
  );
  assert.doesNotMatch(edgeSource, /FX_NODE_PATHS|FX_PATHS|fxPaths/);
});

test("every public FX edge prefix is published in a public contract", () => {
  const concrete = [
    ...FAMILIES.flatMap((family) => family.endpoints).map((endpoint) =>
      concretePath(endpoint.path),
    ),
    ...[...FX_OPENAPI_YAML.matchAll(/^ {2}(\/v2\/fx\/[^:\s]+):/gm)].map(
      (match) => match[1],
    ),
  ];
  for (const prefix of FX_NODE_PATH_PREFIXES) {
    assert.ok(
      concrete.some((path) => path === prefix || path.startsWith(`${prefix}/`)),
      `${prefix} is publicly owned by FX but has no published operation`,
    );
  }
});

test("operator-only FX edge prefixes route to FX without leaking into the public catalogue", () => {
  const concrete = FAMILIES.flatMap((family) => family.endpoints).map(
    (endpoint) => concretePath(endpoint.path),
  );

  assert.deepEqual(FX_NODE_PRIVATE_PATH_PREFIXES, ["/v2/fx/ops"]);
  for (const prefix of FX_NODE_PRIVATE_PATH_PREFIXES) {
    assert.equal(runtimeForPath(`${prefix}/quotes/test/confirmed`), "fx");
    assert.equal(runtimeForPath(`${prefix}/quotes/test/failed`), "fx");
    assert.equal(
      concrete.some((path) => path === prefix || path.startsWith(`${prefix}/`)),
      false,
      `${prefix} must remain an operator-only FX route family`,
    );
  }
});

test("edge forwarding preserves caller credentials and never injects an operator key", () => {
  const internalRequest = edgeSource.match(
    /function internalRequest\(request, headers\) \{[\s\S]*?\n\}/,
  )?.[0];
  assert.ok(internalRequest, "edge internalRequest helper missing");
  assert.match(internalRequest, /new Headers\(request\.headers\)/);
  assert.doesNotMatch(internalRequest, /OPERATOR|API_KEY|authorization\s*:/i);

  // FX forwarding passes an empty override object, so the caller's Authorization
  // and x-api-key survive while Origin is removed for the internal service hop.
  assert.match(
    edgeSource,
    /env\.FX\.fetch\(internalRequest\(target,\s*\{\}\)\)/,
  );
});

test("growth events are owned by the public site edge, not the banking API", () => {
  assert.match(
    edgeSource,
    /import\s*\{[\s\S]*?handleGrowthEvent[\s\S]*?logServerGrowthEvent[\s\S]*?\}\s*from\s*["']\.\/growth-events\.js["']/,
  );
  assert.match(
    edgeSource,
    /url\.pathname\s*===\s*["']\/api\/events["'][\s\S]*?handleGrowthEvent\(request,\s*env\)/,
  );
});

test("successful Builder lifecycle calls emit server-confirmed activation signals", () => {
  assert.match(edgeSource, /builder_blueprint_created/);
  assert.match(edgeSource, /builder_sandbox_provisioned/);
  assert.match(edgeSource, /builder_test_payment/);
  assert.match(
    edgeSource,
    /response\.ok\s*&&\s*growthEvent[\s\S]*?logServerGrowthEvent\(request,\s*env,\s*growthEvent/,
  );
});

test("depth reaches the runtime whose published contract matches the query", () => {
  const owner = (query) =>
    runtimeForPath("/v2/fx/depth", new URLSearchParams(query));
  assert.equal(owner(""), "banking");
  assert.equal(owner("pair=EURC/USDC"), "banking");
  assert.equal(owner("inputAsset=a&outputAsset=b"), "fx");
  assert.equal(owner("inputAsset=a"), "fx");
});
