import assert from "node:assert/strict";
import test from "node:test";
import { fixture, tenant } from "./helpers/tenant.js";
test("a statement does not show another tenant's account id", async (t) => {
  const api = await fixture(t);
  const M = await tenant(api, "maker"),
    K = await tenant(api, "taker");
  const mc = await M.customer(),
    kc = await K.customer();
  const me = await M.account(mc, "EURC", "1000.00"),
    mu = await M.account(mc, "USDC"),
    ku = await K.account(kc, "USDC", "500.00"),
    ke = await K.account(kc, "EURC");
  await M.ok("POST", "/v2/fx/intents", {
    account: me.id,
    receive_account: mu.id,
    from: "EURC",
    to: "USDC",
    amount: "1000.00",
    min_receive: "1000.00",
    mode: "maker",
  });
  const f = await K.ok("POST", "/v2/fx/intents", {
    account: ku.id,
    receive_account: ke.id,
    from: "USDC",
    to: "EURC",
    amount: "100.00",
    min_receive: "1.00",
  });
  assert.equal(f.fill_legs[0].source, "p2p");
  const s = await K.ok("POST", "/v2/statements", { account: ku.id });
  assert.equal(
    s.line_items.some((l) => l.account === mu.id),
    false,
    `taker statement lists maker account ${mu.id}`,
  );
});
test("a past statement closes at the balance on its end date", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "stm");
  const c = await T.customer();
  const a = await T.account(c, "USD", "100.00");
  await new Promise((r) => setTimeout(r, 30));
  const to = new Date().toISOString();
  await new Promise((r) => setTimeout(r, 30));
  await T.ok("POST", `/v2/accounts/${a.id}/credit`, { amount: "900.00" });
  const s = await T.ok("POST", "/v2/statements", { account: a.id, to });
  assert.deepEqual([s.opening_balance, s.closing_balance], ["0.00", "100.00"]);
});
test("two tenants can choose the same simulation_id", async (t) => {
  const api = await fixture(t);
  const A = await tenant(api, "sa"),
    B = await tenant(api, "sb");
  const body = {
    scenario: "payment.success",
    amount: "1.00",
    currency: "USD",
    simulation_id: "sim-1",
  };
  await A.ok("POST", "/v2/sandbox/payments", body);
  assert.equal(
    (await B.call("POST", "/v2/sandbox/payments", body)).status,
    201,
  );
});
test("server-assigned nested ids cannot be set by the request", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "nid");
  const r = await T.ok("POST", "/v2/recipients", { name: "r" });
  const d = await T.ok("POST", `/v2/recipients/${r.id}/destinations`, {
    rail: "ach",
    name: "r",
    id: "dst_mine",
  });
  const r2 = await T.ok("POST", "/v2/recipients", {
    name: "r2",
    destination: { rail: "ach", name: "r2", id: "dst_mine" },
  });
  const app = await T.ok("POST", "/v2/applications", { type: "business" });
  const i = await T.ok("POST", `/v2/applications/${app.id}/individuals`, {
    name: "x",
    id: "ind_mine",
  });
  assert.deepEqual(
    [
      d.id === "dst_mine",
      r2.destinations[0].id === "dst_mine",
      i.id === "ind_mine",
    ],
    [false, false, false],
  );
});
test("name_check cannot be set by PATCH", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "nc");
  const r = await T.ok("POST", "/v2/recipients", { name: "r" });
  const d = await T.ok("POST", `/v2/recipients/${r.id}/destinations`, {
    rail: "ach",
    name: "r",
  });
  const p = await T.call("PATCH", `/v2/destinations/${d.id}`, {
    name_check: "match",
  });
  assert.notEqual(p.body.name_check, "match");
});
test("deleted customers get no mandates or subscriptions", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "del");
  const c = await T.customer();
  await T.ok("DELETE", `/v2/customers/${c.id}`);
  assert.equal(
    (await T.call("POST", "/v2/mandates", { customer: c.id, currency: "USD" }))
      .status,
    409,
  );
});
test("monthly schedule from 31 January runs in February", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "sub");
  const c = await T.customer();
  const m = await T.ok("POST", "/v2/mandates", {
    customer: c.id,
    currency: "USD",
  });
  const s = await T.ok("POST", "/v2/subscriptions", {
    customer: c.id,
    mandate: m.id,
    amount: "1.00",
    currency: "USD",
    interval: "month",
    start_date: "2027-01-31T00:00:00Z",
  });
  assert.match(s.next_run_date, /^2027-02-28/);
});
