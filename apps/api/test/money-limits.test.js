import assert from "node:assert/strict";
import test from "node:test";
import { fixture, tenant } from "./helpers/tenant.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const setup = async (t, n) => {
  const api = await fixture(t);
  const T = await tenant(api, n);
  const c = await T.customer();
  return { api, T, c };
};
for (const amount of ["0.00", "-10.00"])
  test(`ramps reject ${amount}`, async (t) => {
    const { T, c } = await setup(t, "ramp");
    const a = await T.account(c, "USD", "100.00");
    await T.ok("POST", "/v2/ramps/on", {
      account: a.id,
      amount: "50.00",
      to: "USDC",
    });
    const on = await T.call("POST", "/v2/ramps/on", {
      account: a.id,
      amount,
      to: "USDC",
    });
    const b1 = await T.bals(a);
    const off = await T.call("POST", "/v2/ramps/off", {
      account: a.id,
      amount,
      from: "USDC",
    });
    assert.deepEqual(
      [on.status, off.status],
      [400, 400],
      `on ${on.status} ${on.body.kind} ${on.body.status}; after on ${JSON.stringify(b1)}; after off ${JSON.stringify(await T.bals(a))}`,
    );
  });
test("sandbox payments reject zero and negative amounts", async (t) => {
  const { T, c } = await setup(t, "simneg");
  const a = await T.account(c, "USD", "100.00");
  const r = await T.call("POST", "/v2/sandbox/payments", {
    scenario: "payment.success",
    amount: "-10.00",
    currency: "USD",
    account: a.id,
  });
  assert.equal(
    r.status,
    400,
    `status ${r.status}, payment ${r.body.status}, balance ${await T.bal(a)}`,
  );
});
test("a quote that pays nothing cannot take money", async (t) => {
  const { T, c } = await setup(t, "dust");
  const a = await T.account(c, "MYR", "1.00"),
    b = await T.account(c, "USD");
  const q = await T.call("POST", "/v2/quotes", {
    from: "MYR",
    to: "USD",
    amount: "0.04",
  });
  let e;
  if (q.status === 201)
    e = await T.call("POST", `/v2/quotes/${q.body.id}/execute`, {
      from_account: a.id,
      to_account: b.id,
    });
  assert.ok(
    q.status === 400 || e.status === 400,
    `receives ${q.body.receives?.amount}; execute ${e?.status}; MYR ${await T.bal(a)}, USD ${await T.bal(b)}`,
  );
});
test("a firm quote that pays nothing cannot take money", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "dustrfq");
  const c = await T.customer("business");
  const a = await T.account(c, "USDC", "1.00"),
    b = await T.account(c, "EURC");
  const q = await T.call("POST", "/v2/fx/rfq", {
    account: a.id,
    receive_account: b.id,
    from: "USDC",
    to: "EURC",
    amount: "0.01",
  });
  let e;
  if (q.status === 201)
    e = await T.call("POST", `/v2/fx/rfq/${q.body.id}/accept`);
  assert.ok(
    q.status === 400 || e.status === 400,
    `receives ${q.body.receives?.amount}; accept ${e?.status}; USDC ${await T.bal(a)}, EURC ${await T.bal(b)}`,
  );
});
test("post() refuses entries that balance only across currencies", async () => {
  process.env.DB_PATH = join(
    mkdtempSync(join(tmpdir(), "audit-post-")),
    "l.sqlite",
  );
  const { post } = await import("../src/lib.js");
  assert.throws(() =>
    post(
      [
        { account: "external:a", currency: "USD", amount: -100n },
        { account: "external:b", currency: "EUR", amount: 100n },
      ],
      "mixed",
    ),
  );
});
test("approval threshold currency must match the wallet", async (t) => {
  const { T, c } = await setup(t, "chain");
  const w = await T.ok("POST", "/v2/wallets", {
    customer: c.id,
    currency: "USDC",
  });
  await T.ok("POST", `/v2/wallets/${w.id}/credit`, { amount: "1000.00" });
  const ch = await T.call("POST", "/v2/approval-chains", {
    name: "x",
    threshold: { amount: "10.00", currency: "USD" },
    resource: { type: "wallet", id: w.id },
  });
  const s = await T.call("POST", `/v2/wallets/${w.id}/send`, {
    amount: "900.00",
    currency: "USDC",
    to: "0xabc",
  });
  assert.ok(
    ch.status === 400 || s.body.status === "pending_approval",
    `chain ${ch.status}, 900.00 send ${s.body.status}`,
  );
});
test("policy added while a send is pending applies when it executes", async (t) => {
  const { T, c } = await setup(t, "pol");
  const w = await T.ok("POST", "/v2/wallets", {
    customer: c.id,
    currency: "USDC",
  });
  await T.ok("POST", `/v2/wallets/${w.id}/credit`, { amount: "1000.00" });
  await T.ok("POST", "/v2/approval-chains", {
    name: "x",
    threshold: { amount: "10.00", currency: "USDC" },
    resource: { type: "wallet", id: w.id },
  });
  const s = await T.ok("POST", `/v2/wallets/${w.id}/send`, {
    amount: "900.00",
    currency: "USDC",
    to: "0xabc",
  });
  const p = await T.ok("POST", "/v2/policies", {
    name: "cap",
    rules: [{ type: "max_amount", amount: "100.00", currency: "USDC" }],
  });
  await T.ok("POST", `/v2/policies/${p.id}/attach`, {
    type: "wallet",
    id: w.id,
  });
  const r = await T.call("POST", `/v2/approvals/${s.approval}/approve`, {});
  assert.equal(r.status, 400, `approve ${r.status} ${r.body.status}`);
});
test("collateral cannot be cut below what is drawn", async (t) => {
  const { T, c } = await setup(t, "coll");
  const a = await T.account(c, "USD");
  const l = await T.ok("POST", "/v2/credit", {
    account: a.id,
    limit: "100.00",
    collateral: { amount: "200.00", currency: "USD" },
  });
  await T.ok("POST", `/v2/credit/${l.id}/draw`, { amount: "100.00" });
  const r = await T.call("PATCH", `/v2/credit/${l.id}/collateral`, {
    amount: "1.00",
    currency: "USD",
  });
  assert.equal(
    r.status,
    409,
    `patch ${r.status}: drawn ${r.body.drawn?.amount}, collateral ${r.body.collateral?.amount}`,
  );
});
test("accepted firm quotes stay inside max_position", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "rfq");
  const c = await T.customer("business");
  const a = await T.account(c, "USDC", "600000.00"),
    b = await T.account(c, "EURC");
  const request = () =>
    T.call("POST", "/v2/fx/rfq", {
      account: a.id,
      receive_account: b.id,
      from: "USDC",
      to: "EURC",
      amount: "200000.00",
    });
  const first = await request();
  assert.equal(first.status, 201);
  // The open quote is a promise, so a second one would pass the 250000 limit.
  assert.equal((await request()).status, 409);
  await T.ok("POST", `/v2/fx/rfq/${first.body.id}/accept`);
  assert.equal((await request()).status, 409);
});
