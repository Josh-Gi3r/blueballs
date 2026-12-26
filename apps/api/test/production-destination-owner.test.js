import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DB_PATH = join(
  mkdtempSync(join(tmpdir(), "audit-dst-")),
  "l.sqlite",
);
Object.assign(process.env, {
  BANK_API_MODE: "production",
  BANK_PROVIDER_GATEWAY_URL: "http://127.0.0.1:9/unused",
  BANK_PROVIDER_GATEWAY_TOKEN: "provider-gateway-test-token-123456",
  BANK_PROVIDER_ALLOW_INSECURE_LOCALHOST: "true",
  BANK_PROVIDER_PAYLOAD_KEY:
    "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
});
const crypto = await import("../src/provider-payload-crypto.js");
const { prepareProductionProviderIntent } =
  await import("../src/production-provider-intents.js");
test("the queued destination belongs to the transfer's owner", () => {
  const rec = (id, owner, iban) => [
    id,
    {
      id,
      owner,
      name: owner,
      destinations: [{ id: "dst_same", rail: "sepa", iban }],
    },
  ];
  const transfer = {
    id: "trf_1",
    owner: "ten_A",
    recipient: "rcp_A",
    destination: "dst_same",
    amount: { amount: "1.00", currency: "EUR" },
  };
  const db = {
    transfers: new Map([["trf_1", transfer]]),
    recipients: new Map([
      rec("rcp_B", "ten_B", "IBAN_B"),
      rec("rcp_A", "ten_A", "IBAN_A"),
    ]),
    events: [],
  };
  let job;
  prepareProductionProviderIntent({
    mode: "production",
    method: "POST",
    pattern: "/v2/transfers",
    ctx: {},
    result: transfer,
    db,
    commandId: "cmd",
    queue: (j) => ((job = j), { id: "job" }),
  });
  const p = crypto.openProviderPayload(job.payload);
  assert.equal(
    p.recipient.id,
    "rcp_A",
    `sent ${JSON.stringify({ recipient: p.recipient, destination: p.destination })}`,
  );
});
