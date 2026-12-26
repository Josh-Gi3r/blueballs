import assert from "node:assert/strict";
import test from "node:test";
import { fixture, tenant } from "./helpers/tenant.js";
const setup = async (t, n) => {
  const api = await fixture(t);
  const T = await tenant(api, n);
  const c = await T.customer();
  return { T, c };
};
test("close is refused while the account holds ramped stablecoins", async (t) => {
  const { T, c } = await setup(t, "close-token");
  const a = await T.account(c, "USD", "100.00");
  await T.ok("POST", "/v2/ramps/on", {
    account: a.id,
    amount: "100.00",
    to: "USDC",
  });
  const r = await T.call("DELETE", `/v2/accounts/${a.id}`);
  assert.equal(
    r.status,
    409,
    `close returned ${r.status}; balances left ${JSON.stringify(await T.bals(a))}`,
  );
});
test("a cancelled transfer never refunds into a closed account", async (t) => {
  const { T, c } = await setup(t, "close-transfer");
  const a = await T.account(c, "USD", "100.00");
  const tr = await T.ok("POST", "/v2/transfers", {
    from: a.id,
    amount: "100.00",
    rail: "ach",
  });
  const cl = await T.call("DELETE", `/v2/accounts/${a.id}`);
  const ca = await T.call("POST", `/v2/transfers/${tr.id}/cancel`);
  const s = await T.ok("GET", `/v2/accounts/${a.id}`);
  assert.ok(
    !(s.status === "closed" && s.balance.amount !== "0.00"),
    `close ${cl.status}, cancel ${ca.status}, account ${s.status} holding ${s.balance.amount}`,
  );
});
test("a vault never pays into a closed account", async (t) => {
  const { T, c } = await setup(t, "close-vault");
  const a = await T.account(c, "USD", "100.00");
  const v = await T.ok("POST", "/v2/vaults", { account: a.id });
  await T.ok("POST", `/v2/vaults/${v.id}/deposit`, { amount: "100.00" });
  const cl = await T.call("DELETE", `/v2/accounts/${a.id}`);
  const w = await T.call("POST", `/v2/vaults/${v.id}/withdraw`, {
    amount: "40.00",
  });
  const d = await T.call("DELETE", `/v2/vaults/${v.id}`);
  const s = await T.ok("GET", `/v2/accounts/${a.id}`);
  assert.ok(
    !(s.status === "closed" && s.balance.amount !== "0.00"),
    `close ${cl.status}, withdraw ${w.status}, vault close ${d.status}, account ${s.status} holding ${s.balance.amount}`,
  );
});
test("credit cannot be drawn into a closed account", async (t) => {
  const { T, c } = await setup(t, "close-credit");
  const a = await T.account(c, "USD");
  const l = await T.ok("POST", "/v2/credit", {
    account: a.id,
    limit: "100.00",
  });
  const cl = await T.call("DELETE", `/v2/accounts/${a.id}`);
  const d = await T.call("POST", `/v2/credit/${l.id}/draw`, {
    amount: "50.00",
  });
  const s = await T.ok("GET", `/v2/accounts/${a.id}`);
  assert.ok(
    !(s.status === "closed" && s.balance.amount !== "0.00"),
    `close ${cl.status}, draw ${d.status}, account ${s.status} holding ${s.balance.amount}`,
  );
});
test("close is refused while credit is still owed", async (t) => {
  const { T, c } = await setup(t, "close-debt");
  const a = await T.account(c, "USD");
  const l = await T.ok("POST", "/v2/credit", {
    account: a.id,
    limit: "100.00",
  });
  await T.ok("POST", `/v2/credit/${l.id}/draw`, { amount: "50.00" });
  await T.ok("POST", "/v2/transfers", {
    from: a.id,
    amount: "50.00",
    rail: "ach",
  });
  const cl = await T.call("DELETE", `/v2/accounts/${a.id}`);
  assert.equal(
    cl.status,
    409,
    `close ${cl.status} with ${(await T.ok("GET", `/v2/credit/${l.id}`)).drawn.amount} drawn`,
  );
});
test("an LP position never returns into a closed account", async (t) => {
  const { T, c } = await setup(t, "close-lp");
  const a = await T.account(c, "USDC", "100.00");
  const p = await T.ok("POST", "/v2/fx/lp", {
    account: a.id,
    currency: "USDC",
    amount: "100.00",
    pair: "EURC/USDC",
  });
  const cl = await T.call("DELETE", `/v2/accounts/${a.id}`);
  const w = await T.call("POST", `/v2/fx/lp/${p.id}/withdraw`);
  const s = await T.ok("GET", `/v2/accounts/${a.id}`);
  assert.ok(
    !(s.status === "closed" && s.balance.amount !== "0.00"),
    `close ${cl.status}, withdraw ${w.status}, account ${s.status} holding ${s.balance.amount}`,
  );
});
test("a quote cannot be executed into a closed account", async (t) => {
  const { T, c } = await setup(t, "close-quote");
  const a = await T.account(c, "USD", "100.00"),
    b = await T.account(c, "EUR");
  await T.ok("DELETE", `/v2/accounts/${b.id}`);
  const q = await T.ok("POST", "/v2/quotes", {
    from: "USD",
    to: "EUR",
    amount: "50.00",
  });
  const r = await T.call("POST", `/v2/quotes/${q.id}/execute`, {
    from_account: a.id,
    to_account: b.id,
  });
  assert.equal(
    r.status,
    409,
    `execute ${r.status}; closed account holds ${await T.bal(b)}`,
  );
});
test("sandbox funding is refused on a closed account", async (t) => {
  const { T, c } = await setup(t, "close-fund");
  const a = await T.account(c, "USD");
  await T.ok("DELETE", `/v2/accounts/${a.id}`);
  const r = await T.call("POST", `/v2/accounts/${a.id}/credit`, {
    amount: "5.00",
  });
  const p = await T.call("POST", "/v2/sandbox/payments", {
    scenario: "payment.success",
    amount: "5.00",
    currency: "USD",
    account: a.id,
  });
  assert.deepEqual(
    [r.status, p.status],
    [409, 409],
    `closed account holds ${await T.bal(a)}`,
  );
});
