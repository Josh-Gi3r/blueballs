import assert from "node:assert/strict";
import test from "node:test";
import { createPublicReferenceRuntime } from "../src/public-reference-runtime.js";

async function setup(t) {
  let clock = 1_000_000;
  const runtime = await createPublicReferenceRuntime({
    memory: true,
    now: () => clock,
  });
  t.after(() => runtime.close());
  return { ...runtime, advance: (ms) => (clock += ms) };
}

test("an expired quote gives its liquidity back to the next customer", async (t) => {
  const { trades, quotes, advance } = await setup(t);
  const request = { inputAmount: "50000.00", expiresInMs: 1000 };
  const first = await trades.reserveExactInput(request);
  advance(60_000);
  const second = await trades.reserveExactInput(request);
  assert.equal(second.to.amount, first.to.amount);
  assert.equal(quotes.getQuote(first.quoteId).state, "EXPIRED");
  assert.throws(() => quotes.markSubmitted(first.quoteId, "late"), /expired/i);
});

test("an absurd amount is refused before any pricing work", async (t) => {
  const { trades } = await setup(t);
  for (const digits of [16, 3200])
    assert.throws(
      () => trades.previewExactInput({ inputAmount: "9".repeat(digits) }),
      /at most 15 whole digits/,
    );
});
