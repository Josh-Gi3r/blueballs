import assert from "node:assert/strict";
import test from "node:test";
import { fixture, tenant } from "./helpers/tenant.js";
test("a pending_match quote has not credited yet", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "thin");
  const c = await T.customer();
  const a = await T.account(c, "USD", "100.00"),
    b = await T.account(c, "MYR");
  const q = await T.ok("POST", "/v2/quotes", {
    from: "USD",
    to: "MYR",
    amount: "10.00",
  });
  const r = await T.ok("POST", `/v2/quotes/${q.id}/execute`, {
    from_account: a.id,
    to_account: b.id,
  });
  assert.ok(
    r.settlement_status !== "pending_match" || (await T.bal(b)) === "0.00",
    `${r.settlement_status} with MYR ${await T.bal(b)} credited`,
  );
});
test("an expired firm quote is recorded as expired", async (t) => {
  const at = Date.now();
  const api = await fixture(t, {
    nodeArgs: [
      "--import",
      new URL("./helpers/fixed-clock.mjs", import.meta.url).href,
    ],
    env: { BLUEBALLS_TEST_NOW: new Date(at).toISOString() },
  });
  const T = await tenant(api, "exp");
  const c = await T.customer("business");
  const a = await T.account(c, "USDC", "100.00"),
    b = await T.account(c, "EURC");
  const q = await T.ok("POST", "/v2/fx/rfq", {
    account: a.id,
    receive_account: b.id,
    from: "USDC",
    to: "EURC",
    amount: "10.00",
  });
  await api.restart({
    env: { BLUEBALLS_TEST_NOW: new Date(at + 120000).toISOString() },
  });
  const r = await T.call("POST", `/v2/fx/rfq/${q.id}/accept`);
  assert.equal(r.status, 409);
  assert.equal((await T.ok("GET", "/v2/fx/rfq")).data[0].status, "expired");
});
