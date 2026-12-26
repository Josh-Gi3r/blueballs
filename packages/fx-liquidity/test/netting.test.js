import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planNetting } from "../src/netting.js";

const CODES = ["USD", "EUR", "GBP", "SGD", "PHP", "IDR", "BRL", "MXN"];
const VALUES = [
  1_000_000, 1_083_000, 1_271_000, 742_000, 17_300, 61, 183_000, 55_100,
];
const COSTS = [0, 200, 250, 600, 2_500, 3_000, 1_800, 1_234];
const currencies = Object.fromEntries(
  CODES.map((code, i) => [
    code,
    { valueNumerator: VALUES[i], valueDenominator: 100, dealerCost: COSTS[i] },
  ]),
);
const flat = (codes, dealerCost = 1_000) =>
  Object.fromEntries(
    codes.map((c) => [
      c,
      { valueNumerator: 1, valueDenominator: 1, dealerCost },
    ]),
  );
const pay = (id, from, to, amount) => ({
  id,
  from,
  to,
  amount: BigInt(amount),
});

function random(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randomPayments(seed) {
  const next = random(seed);
  const count = 1 + Math.floor(next() * 40);
  const width = 2 + Math.floor(next() * (CODES.length - 1));
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor(next() * width);
    const to = (from + 1 + Math.floor(next() * (width - 1))) % width;
    const amount = 30_000 + Math.floor(next() ** 4 * 5e9);
    return pay(`p${i}`, CODES[from], CODES[to], amount);
  });
}
const sum = (values) => values.reduce((total, value) => total + value, 0n);
const abs = (value) => (value < 0n ? -value : value);
const RUNS = 3_000;

describe("netting", () => {
  it("cancels a three-currency ring that no pair could cancel", () => {
    const plan = planNetting({
      payments: [
        pay("a", "EUR", "SGD", 100),
        pay("b", "SGD", "GBP", 100),
        pay("c", "GBP", "EUR", 100),
      ],
      currencies: flat(["EUR", "SGD", "GBP"]),
    });
    assert.equal(plan.pairwiseDealerVolume, 300n);
    assert.equal(plan.dealerVolume, 0n);
    assert.equal(plan.dealerCost, 0n);
    assert.deepEqual(plan.trades, []);
    assert.deepEqual(plan.loops, [
      { currencies: ["EUR", "SGD", "GBP"], value: 100n },
    ]);
    assert.deepEqual(
      plan.payments.map((p) => p.fee),
      [0n, 0n, 0n],
    );
  });

  it("pays the payment that brings balance and charges the one that adds to the gap", () => {
    const plan = planNetting({
      payments: [
        pay("push", "EUR", "SGD", 3_000_000),
        pay("relief", "SGD", "EUR", 1_000_000),
      ],
      currencies: flat(["EUR", "SGD"]),
    });
    assert.deepEqual(
      plan.payments.map((p) => [p.fee, p.alone]),
      [
        [6_000n, 6_000n],
        [-2_000n, 2_000n],
      ],
    );
    assert.equal(plan.dealerCost, 4_000n);
    assert.deepEqual(plan.trades, [
      { sell: "EUR", buy: "SGD", value: 2_000_000n },
    ]);
  });

  it("charges a lone payment exactly the dealer's price", () => {
    const [only] = planNetting({
      payments: [pay("x", "EUR", "PHP", 123_457)],
      currencies,
    }).payments;
    assert.equal(only.fee, only.alone);
  });

  it(`keeps every guarantee across ${RUNS} random pools`, () => {
    for (let seed = 1; seed <= RUNS; seed += 1) {
      const payments = randomPayments(seed);
      const plan = planNetting({ payments, currencies });
      const at = `seed ${seed}`;

      assert.equal(
        sum(plan.payments.map((p) => p.fee)),
        plan.dealerCost,
        `${at}: fees equal cost`,
      );
      for (const p of plan.payments) {
        assert.ok(p.fee <= p.alone, `${at}: ${p.id} pays no more than alone`);
        const { valueNumerator: n, valueDenominator: d } = currencies[p.to];
        assert.ok(
          p.payout * BigInt(n) <= p.value * BigInt(d),
          `${at}: payout never exceeds value`,
        );
      }
      assert.equal(
        sum(plan.positions.map((p) => p.net)),
        0n,
        `${at}: positions level`,
      );
      assert.equal(
        plan.dealerVolume * 2n,
        sum(plan.positions.map((p) => abs(p.net))),
        `${at}: volume`,
      );
      assert.ok(
        plan.dealerVolume <= plan.pairwiseDealerVolume &&
          plan.pairwiseDealerVolume <= plan.gross,
        at,
      );
      assert.ok(
        plan.trades.length < plan.positions.length,
        `${at}: few trades`,
      );

      const left = new Map(plan.positions.map((p) => [p.currency, p.net]));
      for (const t of plan.trades) {
        assert.ok(t.value > 0n && t.sell !== t.buy);
        left.set(t.sell, left.get(t.sell) - t.value);
        left.set(t.buy, left.get(t.buy) + t.value);
      }
      assert.ok(
        [...left.values()].every((v) => v === 0n),
        `${at}: trades level the pool`,
      );

      const flow = new Map();
      for (const p of plan.payments)
        flow.set(p.from + p.to, (flow.get(p.from + p.to) ?? 0n) + p.value);
      for (const { currencies: loop, value } of plan.loops) {
        assert.ok(value > 0n && new Set(loop).size === loop.length);
        loop.forEach((from, i) => {
          const key = from + loop[(i + 1) % loop.length];
          flow.set(key, flow.get(key) - value);
          assert.ok(flow.get(key) >= 0n, `${at}: loops use real payments once`);
        });
      }
    }
  });

  it("gives the same fees in any order", () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const payments = randomPayments(seed);
      const fees = (list) =>
        new Map(
          planNetting({ payments: list, currencies }).payments.map((p) => [
            p.id,
            p.fee,
          ]),
        );
      const forward = fees(payments);
      for (const [id, fee] of fees([...payments].reverse()))
        assert.equal(fee, forward.get(id));
    }
  });

  it("gives nothing for splitting a payment", () => {
    const table = flat(["EUR", "SGD", "GBP"]);
    const rest = [
      pay("a", "SGD", "GBP", 7_000_000),
      pay("b", "GBP", "EUR", 2_000_000),
    ];
    const whole = planNetting({
      payments: [...rest, pay("w", "EUR", "SGD", 9_000_000)],
      currencies: table,
    });
    const parts = Array.from({ length: 9 }, (_, i) =>
      pay(`w${i}`, "EUR", "SGD", 1_000_000),
    );
    const split = planNetting({
      payments: [...rest, ...parts],
      currencies: table,
    });
    assert.equal(
      sum(split.payments.filter((p) => p.id.startsWith("w")).map((p) => p.fee)),
      whole.payments[2].fee,
    );
  });

  it("refuses input it cannot settle exactly", () => {
    const table = flat(["EUR", "SGD"]);
    const plan =
      (payments, c = table) =>
      () =>
        planNetting({ payments, currencies: c });
    assert.throws(plan([]), /non-empty/);
    assert.throws(
      plan([pay("a", "EUR", "SGD", 1), pay("a", "SGD", "EUR", 1)]),
      /duplicate/,
    );
    assert.throws(plan([pay("a", "EUR", "EUR", 1)]), /change currency/);
    assert.throws(plan([pay("a", "EUR", "JPY", 1)]), /no rate/);
    assert.throws(plan([pay("a", "EUR", "SGD", 0)]), /positive/);
    assert.throws(
      plan([{ id: "a", from: "EUR", to: "SGD", amount: 1.5 }]),
      /integer/,
    );
    assert.throws(
      plan([pay("a", "EUR", "SGD", 1)], flat(["EUR", "SGD"], -1)),
      /dealerCost/,
    );
    assert.throws(plan([pay("a", "EUR", "toString", 1)]), /no rate/);
  });

  it("plans ten thousand payments quickly", () => {
    const next = random(9);
    const payments = Array.from({ length: 10_000 }, (_, i) => {
      const from = Math.floor(next() * 8);
      return pay(
        `p${i}`,
        CODES[from],
        CODES[(from + 1 + Math.floor(next() * 7)) % 8],
        1e6 + Math.floor(next() * 1e8),
      );
    });
    const started = performance.now();
    planNetting({ payments, currencies });
    assert.ok(performance.now() - started < 1_000);
  });

  it("rounds a payout once, and refuses a payment that would pay nothing", () => {
    const rates = {
      SGD: { valueNumerator: 742_000, valueDenominator: 1e6, dealerCost: 10 },
      MYR: { valueNumerator: 213_000, valueDenominator: 1e6, dealerCost: 10 },
      VND: { valueNumerator: 40, valueDenominator: 1e6, dealerCost: 10 },
      BTC: { valueNumerator: 90_000, valueDenominator: 1, dealerCost: 10 },
    };
    const payout = (to, amount) =>
      planNetting({
        payments: [pay("a", "SGD", to, amount)],
        currencies: rates,
      }).payments[0].payout;
    assert.equal(payout("MYR", 100), 348n);
    assert.equal(payout("VND", 101), 1_873_550n);
    assert.throws(() => payout("BTC", 100), /too small/);
  });
});
