import assert from "node:assert/strict";
import test from "node:test";
import { createApiFixture } from "./helpers/api-process.js";

const cents = (text) => BigInt(text.replace(".", ""));

test("the netting plan settles a ring, prices balance and never stores anything", async (t) => {
  const api = await createApiFixture({ env: {} });
  t.after(() => api.close());
  const plan = (body) => api.request("POST", "/v2/fx/netting", { body });

  const ring = await plan({
    payments: [
      { from: "EUR", to: "SGD", amount: "10000.00" },
      { from: "SGD", to: "PHP", amount: "14595.68" },
      { from: "PHP", to: "EUR", amount: "694230.76" },
    ],
    rates: { PHP: "0.0156" },
  });
  assert.equal(ring.status, 200, JSON.stringify(ring.body));
  assert.equal(ring.body.loops[0].currencies.length, 3);
  assert.ok(cents(ring.body.dealer_volume) <= 2n);
  assert.ok(cents(ring.body.dealer_volume_pair_netting) > 3_000_000n);
  assert.deepEqual(
    ring.body.currencies.map((c) => [c.currency, c.rate_source]),
    [
      ["EUR", "reference"],
      ["PHP", "request"],
      ["SGD", "reference"],
    ],
  );

  const mixed = await plan({
    payments: [
      { id: "push", from: "EUR", to: "USDC", amount: "9000.00" },
      { id: "relief", from: "USDC", to: "EUR", amount: "2500.00" },
    ],
    dealer_cost_bps: { EUR: 2.5, USDC: 1 },
  });
  assert.equal(mixed.status, 200, JSON.stringify(mixed.body));
  const [push, relief] = mixed.body.payments;
  assert.ok(cents(push.fee) > 0n && cents(push.fee) <= cents(push.fee_alone));
  assert.ok(cents(relief.fee) < 0n);
  assert.equal(
    cents(push.fee) + cents(relief.fee),
    cents(mixed.body.dealer_cost),
  );

  const one = { from: "EUR", to: "USD", amount: "10.00" };
  for (const [body, detail] of [
    [{ payments: [] }, /payments/],
    [{ payments: Array(1_001).fill(one) }, /maxItems/],
    [{ payments: [{ ...one, from: "BRL" }] }, /rates\.BRL/],
    [{ payments: [{ ...one, amount: "-5.00" }] }, /positive/],
    [{ payments: [{ ...one, amount: "1.005" }] }, /decimal places/],
    [{ payments: [{ ...one, to: "EUR" }] }, /change currency/],
    [{ payments: [one], rates: { EUR: "0" } }, /positive decimal/],
    [{ payments: [one], dealer_cost_bps: { EUR: 0.001 } }, /two decimal/],
  ]) {
    const refused = await plan(body);
    assert.equal(refused.status, 400, JSON.stringify(refused.body));
    assert.match(JSON.stringify(refused.body), detail);
  }
});
