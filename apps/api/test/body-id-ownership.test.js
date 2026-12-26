import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { fixture, tenant } from "./helpers/tenant.js";
test("every body id is refused for another tenant", async (t) => {
  const api = await fixture(t);
  const O = await tenant(api, "own"),
    X = await tenant(api, "oth");
  const oc = await O.customer("business"),
    xc = await X.customer("business");
  const ou = await O.account(oc, "USD", "100.00"),
    oe = await O.account(oc, "EUR"),
    os = await O.account(oc, "USDC", "100.00"),
    oec = await O.account(oc, "EURC");
  const xu = await X.account(xc, "USD", "100.00"),
    xs = await X.account(xc, "USDC", "100.00");
  await X.account(xc, "EURC");
  const ow = await O.ok("POST", "/v2/wallets", {
    customer: oc.id,
    currency: "USD",
  });
  const ocard = await O.ok("POST", "/v2/cards", {
    customer: oc.id,
    account: ou.id,
    type: "virtual",
  });
  const om = await O.ok("POST", "/v2/mandates", {
    customer: oc.id,
    currency: "USD",
  });
  const or = await O.ok("POST", "/v2/recipients", { name: "r" });
  const od = await O.ok("POST", `/v2/recipients/${or.id}/destinations`, {
    rail: "ach",
    name: "r",
  });
  const oa = await O.ok("POST", `/v2/cards/${ocard.id}/authorisations`, {
    amount: "1.00",
    merchant: {},
  });
  await O.ok("POST", `/v2/authorisations/${oa.id}/approve`);
  const q = await X.ok("POST", "/v2/quotes", {
    from: "USD",
    to: "EUR",
    amount: "1.00",
  });
  const p = await X.ok("POST", "/v2/policies", { name: "p" });
  const T = { amount: "1.00", currency: "USD" };
  const cases = [
    ["/v2/accounts", { customer: oc.id, currency: "USD" }],
    ["/v2/applications", { type: "individual", customer: oc.id }],
    ["/v2/wallets", { customer: oc.id, currency: "USD" }],
    ["/v2/mandates", { customer: oc.id, currency: "USD" }],
    ["/v2/cards", { customer: oc.id, account: xu.id, type: "virtual" }],
    ["/v2/cards", { customer: xc.id, account: ou.id, type: "virtual" }],
    ["/v2/transfers", { from: ou.id, amount: "1.00", rail: "ach" }],
    [
      "/v2/transfers",
      { from: xu.id, amount: "1.00", rail: "ach", recipient: or.id },
    ],
    [
      "/v2/transfers",
      { from: xu.id, amount: "1.00", rail: "ach", destination: od.id },
    ],
    ["/v2/vaults", { account: ou.id }],
    ["/v2/credit", { account: ou.id, limit: "1.00" }],
    ["/v2/statements", { account: ou.id }],
    ["/v2/ramps/on", { account: ou.id, amount: "1.00", to: "USDC" }],
    ["/v2/ramps/off", { account: ou.id, amount: "1.00", from: "USDC" }],
    [`/v2/quotes/${q.id}/execute`, { from_account: ou.id, to_account: oe.id }],
    [`/v2/quotes/${q.id}/execute`, { from_account: xu.id, to_account: oe.id }],
    [
      "/v2/subscriptions",
      { customer: oc.id, mandate: om.id, ...T, interval: "day" },
    ],
    [
      "/v2/subscriptions",
      { customer: xc.id, mandate: om.id, ...T, interval: "day" },
    ],
    ["/v2/disputes", { authorisation: oa.id, reason_code: "R10" }],
    [`/v2/policies/${p.id}/attach`, { type: "wallet", id: ow.id }],
    [`/v2/policies/${p.id}/attach`, { type: "card", id: ocard.id }],
    [
      "/v2/approval-chains",
      { name: "c", threshold: T, resource: { type: "wallet", id: ow.id } },
    ],
    [
      "/v2/fx/intents",
      {
        account: os.id,
        from: "USDC",
        to: "EURC",
        amount: "1.00",
        min_receive: "0.01",
      },
    ],
    [
      "/v2/fx/intents",
      {
        account: xs.id,
        receive_account: oec.id,
        from: "USDC",
        to: "EURC",
        amount: "1.00",
        min_receive: "0.01",
      },
    ],
    [
      "/v2/fx/rfq",
      { account: os.id, from: "USDC", to: "EURC", amount: "1.00" },
    ],
    [
      "/v2/fx/rfq",
      {
        account: xs.id,
        receive_account: oec.id,
        from: "USDC",
        to: "EURC",
        amount: "1.00",
      },
    ],
    [
      "/v2/fx/lp",
      { account: os.id, currency: "USDC", amount: "1.00", pair: "EURC/USDC" },
    ],
    [
      "/v2/sandbox/payments",
      { scenario: "payment.success", ...T, account: ou.id },
    ],
    [
      "/v2/sandbox/onboarding",
      { scenario: "onboarding.approved", customer: oc.id },
    ],
  ];
  const bad = [];
  for (const [path, b] of cases) {
    const r = await X.call("POST", path, b);
    if (r.status !== 404) bad.push([path, b, r.status]);
  }
  const f = await X.call("PUT", "/v2/fees/config", { payout_account: ou.id });
  if (f.status !== 404) bad.push(["fees", f.status]);
  assert.deepEqual(bad, []);
});
test("card approval chain rejects another tenant's card", async (t) => {
  const api = await fixture(t);
  const O = await tenant(api, "oc"),
    X = await tenant(api, "xc");
  const c = await O.customer(),
    a = await O.account(c, "USD");
  const card = await O.ok("POST", "/v2/cards", {
    customer: c.id,
    account: a.id,
    type: "virtual",
  });
  const r = await X.call("POST", "/v2/approval-chains", {
    name: "c",
    threshold: { amount: "1.00", currency: "USD" },
    resource: { type: "card", id: card.id },
  });
  assert.equal(
    r.status,
    404,
    `chain stored with resource ${JSON.stringify(r.body.resource)}`,
  );
});
test("concurrent repeats apply once and every currency nets to zero", async (t) => {
  const api = await fixture(t);
  const T = await tenant(api, "twice");
  const c = await T.customer("business");
  const u = await T.account(c, "USD", "1000.00"),
    e = await T.account(c, "EUR"),
    s = await T.account(c, "USDC", "1000.00"),
    ec = await T.account(c, "EURC");
  const tr = await T.ok("POST", "/v2/transfers", {
      from: u.id,
      amount: "10.00",
      rail: "ach",
    }),
    q = await T.ok("POST", "/v2/quotes", {
      from: "USD",
      to: "EUR",
      amount: "10.00",
    }),
    rfq = await T.ok("POST", "/v2/fx/rfq", {
      account: s.id,
      receive_account: ec.id,
      from: "USDC",
      to: "EURC",
      amount: "10.00",
    }),
    lp = await T.ok("POST", "/v2/fx/lp", {
      account: s.id,
      currency: "USDC",
      amount: "10.00",
      pair: "EURC/USDC",
    }),
    v = await T.ok("POST", "/v2/vaults", { account: u.id });
  await T.ok("POST", `/v2/vaults/${v.id}/deposit`, { amount: "10.00" });
  const card = await T.ok("POST", "/v2/cards", {
      customer: c.id,
      account: u.id,
      type: "virtual",
    }),
    au = await T.ok("POST", `/v2/cards/${card.id}/authorisations`, {
      amount: "10.00",
      merchant: {},
    });
  const sim = await T.ok("POST", "/v2/sandbox/payments", {
    scenario: "payment.unconfirmed",
    amount: "10.00",
    currency: "USD",
    account: u.id,
  });
  for (const [m, p, b] of [
    ["POST", `/v2/transfers/${tr.id}/cancel`],
    [
      "POST",
      `/v2/quotes/${q.id}/execute`,
      { from_account: u.id, to_account: e.id },
    ],
    ["POST", `/v2/fx/rfq/${rfq.id}/accept`],
    ["POST", `/v2/fx/lp/${lp.id}/withdraw`],
    ["DELETE", `/v2/vaults/${v.id}`],
    ["POST", `/v2/authorisations/${au.id}/approve`],
    ["POST", `/v2/sandbox/${sim.id}/advance`, {}],
  ]) {
    const r = await Promise.all([1, 2, 3].map(() => T.call(m, p, b)));
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 409, 409], p);
  }
  assert.equal(await T.bal(u), "990.00");
  assert.equal(await T.bal(s), "990.00");
  await api.stop();
  const db = new DatabaseSync(api.databasePath);
  const n = {};
  for (const r of db.prepare("select txn,currency,amount from ledger").all()) {
    const k = r.txn + r.currency;
    n[k] = (n[k] ?? 0n) + BigInt(r.amount);
  }
  db.close();
  assert.ok(Object.values(n).every((x) => x === 0n));
});
