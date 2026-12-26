import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createApiFixture } from "./helpers/api-process.js";

async function fxCustomer(api, key, name, type = "individual") {
  const customer = await api.request("POST", "/v2/customers", {
    key,
    body: { type, name },
  });
  assert.equal(customer.status, 201);
  const verified = await api.request(
    "POST",
    `/v2/customers/${customer.body.id}/verify`,
    { key, body: { decision: "approved" } },
  );
  assert.equal(verified.status, 200);

  const account = async (currency) => {
    const response = await api.request("POST", "/v2/accounts", {
      key,
      body: { customer: customer.body.id, currency },
    });
    assert.equal(response.status, 201);
    return response.body;
  };
  return {
    customer: customer.body,
    usdc: await account("USDC"),
    eurc: await account("EURC"),
  };
}

async function credit(api, key, account, amount) {
  const response = await api.request(
    "POST",
    `/v2/accounts/${account.id}/credit`,
    { key, body: { amount } },
  );
  assert.equal(response.status, 200);
  return response.body;
}

async function balance(api, key, account) {
  return (await api.request("GET", `/v2/accounts/${account.id}`, { key })).body
    .balance.amount;
}

test("firm FX quote debits source currency and credits explicit receive account", async (t) => {
  const api = await createApiFixture();
  t.after(() => api.close());
  const tenant = await api.signup("rfq-accounts@example.test");
  const trader = await fxCustomer(api, tenant.key, "Integrator", "business");
  await credit(api, tenant.key, trader.usdc, "1000.00");

  const quoted = await api.request("POST", "/v2/fx/rfq", {
    key: tenant.key,
    body: {
      account: trader.usdc.id,
      receive_account: trader.eurc.id,
      from: "USDC",
      to: "EURC",
      amount: "100.00",
    },
  });
  assert.equal(quoted.status, 201);
  assert.equal(quoted.body.account, trader.usdc.id);
  assert.equal(quoted.body.receive_account, trader.eurc.id);

  const accepted = await api.request(
    "POST",
    `/v2/fx/rfq/${quoted.body.id}/accept`,
    { key: tenant.key, body: {} },
  );
  assert.equal(accepted.status, 200);
  assert.equal(await balance(api, tenant.key, trader.usdc), "900.00");
  assert.notEqual(await balance(api, tenant.key, trader.eurc), "0.00");
});

test("P2P FX pays each side into its target-currency account", async (t) => {
  const api = await createApiFixture();
  t.after(() => api.close());
  const takerTenant = await api.signup("p2p-taker@example.test");
  const makerTenant = await api.signup("p2p-maker@example.test");
  const taker = await fxCustomer(api, takerTenant.key, "Taker");
  const maker = await fxCustomer(api, makerTenant.key, "Maker");

  await credit(api, takerTenant.key, taker.usdc, "500.00");
  await credit(api, makerTenant.key, maker.eurc, "500.00");

  const makerIntent = await api.request("POST", "/v2/fx/intents", {
    key: makerTenant.key,
    body: {
      account: maker.eurc.id,
      receive_account: maker.usdc.id,
      from: "EURC",
      to: "USDC",
      amount: "500.00",
      min_receive: "1.00",
      mode: "maker",
    },
  });
  assert.equal(makerIntent.status, 201);
  assert.equal(makerIntent.body.resting, true);

  const fill = await api.request("POST", "/v2/fx/intents", {
    key: takerTenant.key,
    body: {
      account: taker.usdc.id,
      receive_account: taker.eurc.id,
      from: "USDC",
      to: "EURC",
      amount: "100.00",
      min_receive: "1.00",
      mode: "taker",
    },
  });
  assert.equal(fill.status, 201);
  assert.equal(fill.body.filled, true);
  assert.equal(fill.body.fill_legs[0].source, "p2p");

  assert.equal(await balance(api, takerTenant.key, taker.usdc), "400.00");
  assert.notEqual(await balance(api, takerTenant.key, taker.eurc), "0.00");
  assert.notEqual(await balance(api, makerTenant.key, maker.usdc), "0.00");
  assert.ok(Number(await balance(api, makerTenant.key, maker.eurc)) < 500);
});

const order = (api, key, account, from, to, amount, extra = {}) =>
  api.request("POST", "/v2/fx/intents", {
    key,
    body: {
      account: account.id,
      from,
      to,
      amount,
      min_receive: "1.00",
      ...extra,
    },
  });

async function makerAndTaker(t, name) {
  const api = await createApiFixture();
  t.after(() => api.close());
  const makerKey = (await api.signup(`${name}-maker@example.test`)).key;
  const takerKey = (await api.signup(`${name}-taker@example.test`)).key;
  const maker = await fxCustomer(api, makerKey, "Maker", "business");
  const taker = await fxCustomer(api, takerKey, "Taker", "business");
  await credit(api, makerKey, maker.eurc, "1000.00");
  await credit(api, takerKey, taker.usdc, "5000.00");
  return { api, makerKey, takerKey, maker, taker };
}

/** Rewrite stored rows the way versions before receive accounts wrote them. */
async function forgetReceiveAccounts(api, table) {
  await api.stop();
  const store = new DatabaseSync(api.databasePath);
  store.exec(
    `UPDATE "${table}" SET data = json_remove(data, '$.receive_account')`,
  );
  store.close();
  await api.start();
}

test("an order from before receive accounts still settles, or is skipped", async (t) => {
  const { api, makerKey, takerKey, maker, taker } = await makerAndTaker(
    t,
    "old",
  );
  await order(api, makerKey, maker.eurc, "EURC", "USDC", "500.00", {
    mode: "maker",
    ttl_seconds: 3600,
  });
  await forgetReceiveAccounts(api, "fxIntents");

  const filled = await order(
    api,
    takerKey,
    taker.usdc,
    "USDC",
    "EURC",
    "10.00",
  );
  assert.equal(filled.status, 201);
  assert.equal(filled.body.fill_legs[0].source, "p2p");
  assert.equal(await balance(api, makerKey, maker.usdc), "10.00");

  // A second USDC account makes the destination ambiguous, so use other liquidity.
  await api.request("POST", "/v2/accounts", {
    key: makerKey,
    body: { customer: maker.customer.id, currency: "USDC" },
  });
  const rerouted = await order(
    api,
    takerKey,
    taker.usdc,
    "USDC",
    "EURC",
    "10.00",
  );
  assert.equal(rerouted.status, 201);
  assert.ok(rerouted.body.fill_legs.every((leg) => leg.source !== "p2p"));
});

test("a firm quote from before receive accounts can still be accepted", async (t) => {
  const { api, takerKey, taker } = await makerAndTaker(t, "old-rfq");
  const quoted = await api.request("POST", "/v2/fx/rfq", {
    key: takerKey,
    body: {
      account: taker.usdc.id,
      from: "USDC",
      to: "EURC",
      amount: "100.00",
    },
  });
  await forgetReceiveAccounts(api, "fxRfqs");
  const accepted = await api.request(
    "POST",
    `/v2/fx/rfq/${quoted.body.id}/accept`,
    { key: takerKey, body: {} },
  );
  assert.equal(accepted.status, 200);
  assert.equal(
    await balance(api, takerKey, taker.eurc),
    quoted.body.receives.amount,
  );
});

test("a maker is never paid into an account closed after the order", async (t) => {
  const { api, makerKey, takerKey, maker, taker } = await makerAndTaker(
    t,
    "shut",
  );
  await order(api, makerKey, maker.eurc, "EURC", "USDC", "500.00", {
    mode: "maker",
  });
  const closed = await api.request("DELETE", `/v2/accounts/${maker.usdc.id}`, {
    key: makerKey,
  });
  assert.equal(closed.status, 200);
  const filled = await order(
    api,
    takerKey,
    taker.usdc,
    "USDC",
    "EURC",
    "100.00",
  );
  assert.equal(filled.status, 201);
  assert.ok(filled.body.fill_legs.every((leg) => leg.source !== "p2p"));
  assert.equal(await balance(api, makerKey, maker.usdc), "0.00");
  assert.equal(await balance(api, makerKey, maker.eurc), "1000.00");
});

test("two resting orders on one balance fill only what it holds", async (t) => {
  const { api, makerKey, takerKey, maker, taker } = await makerAndTaker(
    t,
    "twice",
  );
  for (let index = 0; index < 2; index += 1) {
    const resting = await order(
      api,
      makerKey,
      maker.eurc,
      "EURC",
      "USDC",
      "1000.00",
      {
        mode: "maker",
      },
    );
    assert.equal(resting.status, 201);
  }
  const filled = await order(
    api,
    takerKey,
    taker.usdc,
    "USDC",
    "EURC",
    "1500.00",
  );
  assert.equal(filled.status, 201, JSON.stringify(filled.body));
  assert.deepEqual(
    filled.body.fill_legs
      .filter((leg) => !leg.declined)
      .map((leg) => leg.source),
    ["p2p", "principal"],
  );
  assert.equal(await balance(api, makerKey, maker.eurc), "0.00");
  assert.equal(
    await balance(api, takerKey, taker.eurc),
    filled.body.received.amount,
  );
});
