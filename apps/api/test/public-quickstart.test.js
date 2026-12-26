import assert from "node:assert/strict";
import test from "node:test";
import { runBankingQuickstart } from "../../../examples/banking-quickstart.mjs";
import { runNettingExample } from "../../../examples/fx-netting.mjs";
import { createApiFixture } from "./helpers/api-process.js";

test("the public banking quickstart executes against a clean API", async (t) => {
  const api = await createApiFixture();
  t.after(() => api.close());
  const result = await runBankingQuickstart({
    baseUrl: api.baseUrl,
    email: "public-quickstart@example.test",
  });
  assert.match(result.tenant_id, /^ten_/);
  assert.match(result.customer, /^cus_/);
  assert.equal(result.settlement_status, "settled");
  assert.equal(result.balances.USD, "400.00");
  assert.notEqual(result.balances.EUR, "0.00");
  assert.ok(result.usd_ledger_entries >= 2);
});

test("the public netting example leaves the documented remainder", async (t) => {
  const api = await createApiFixture();
  t.after(() => api.close());
  const plan = await runNettingExample({ baseUrl: api.baseUrl });
  assert.equal(plan.total, "132520.00");
  assert.equal(plan.dealer_volume_pair_netting, "132520.00");
  assert.equal(plan.dealer_volume, "2860.00");
  assert.equal(plan.dealer_cost, "5.72");
  assert.deepEqual(
    plan.payments.map((payment) => payment.fee),
    ["90.72", "0.00", "-85.00"],
  );
});
