import assert from "node:assert/strict";
import { createApiFixture } from "./api-process.js";
export async function tenant(api, name) {
  const { key } = await api.signup(name + "@example.test");
  const call = (m, p, body) => api.request(m, p, { key, body });
  const ok = async (m, p, body) => {
    const r = await call(m, p, body);
    assert.ok(
      r.status < 300,
      `setup ${m} ${p}: ${r.status} ${JSON.stringify(r.body)}`,
    );
    return r.body;
  };
  const customer = async (type = "individual") => {
    const c = await ok("POST", "/v2/customers", { type, name });
    await ok("POST", `/v2/customers/${c.id}/verify`, { decision: "approved" });
    return c;
  };
  const account = async (c, currency, amount) => {
    const a = await ok("POST", "/v2/accounts", { customer: c.id, currency });
    if (amount) await ok("POST", `/v2/accounts/${a.id}/credit`, { amount });
    return a;
  };
  const bal = async (a) =>
    (await ok("GET", `/v2/accounts/${a.id}`)).balance.amount;
  const bals = async (a) =>
    Object.fromEntries(
      (
        await ok("GET", `/v2/ledger/balances?account=${a.id}&limit=100`)
      ).data.map((r) => [r.currency, r.balance]),
    );
  return { key, call, ok, customer, account, bal, bals };
}
export async function fixture(t, opts) {
  const api = await createApiFixture(opts);
  t.after(() => api.close());
  return api;
}
