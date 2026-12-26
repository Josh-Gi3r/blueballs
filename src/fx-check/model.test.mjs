import assert from "node:assert/strict";
import test from "node:test";
import { EXAMPLE, plan, readLines, share } from "./model.ts";

test("reads pasted lines and says which ones it left out", () => {
  const { entries, problems } = readLines(
    'from,to,amount\neur, sgd, 1,250,000.5, Rent\nGBP\tUSD\t"300"\nEUR → SGD 40, Rent\n\nEUR, XXX, 5\nEUR, EUR, 5\nhello 5',
  );
  assert.deepEqual(entries, [
    { id: "Rent", from: "EUR", to: "SGD", amount: 125000050n },
    { id: "Payment 3", from: "GBP", to: "USD", amount: 30000n },
    { id: "Rent (2)", from: "EUR", to: "SGD", amount: 4000n },
  ]);
  assert.deepEqual(problems, ["Line 6 (no rate for XXX)", "Line 7", "Line 8"]);
});

test("every example line is read and the pool needs less than pair matching", () => {
  const { entries, problems } = readLines(EXAMPLE);
  assert.equal(entries.length, EXAMPLE.split("\n").length);
  assert.deepEqual(problems, []);
  const result = plan(entries, 10);
  assert.ok(result.dealerVolume < result.pairwiseDealerVolume);
  assert.ok(result.payments.some(({ fee }) => fee < 0n));
});

test("never rounds a remainder away", () => {
  assert.equal(share(999n, 1000n), "99%");
  assert.equal(share(1n, 1000n), "under 1%");
  assert.equal(share(0n, 1000n), "0%");
});
