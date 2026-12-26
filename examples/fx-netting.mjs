#!/usr/bin/env node
/**
 * Settle three payments against one another. No two of them match, yet only a
 * small remainder needs a dealer. No key is needed and nothing is stored.
 */
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const POOL = {
  payments: [
    { id: "suppliers", from: "EUR", to: "SGD", amount: "42000.00" },
    { id: "payroll", from: "SGD", to: "PHP", amount: "58000.00" },
    { id: "exports", from: "PHP", to: "EUR", amount: "2500000.00" },
  ],
  // Example values of one unit in US dollars. Replace them with your own.
  rates: { EUR: "1.08", SGD: "0.77", PHP: "0.017" },
};

export async function runNettingExample({
  baseUrl = "http://127.0.0.1:5290",
  pool = POOL,
} = {}) {
  const response = await fetch(`${baseUrl}/v2/fx/netting`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(pool),
  });
  const plan = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${plan.detail}`);
  return plan;
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  const plan = await runNettingExample({ baseUrl: process.argv[2] });
  const share = (value) =>
    `${((Number(value) / Number(plan.total)) * 100).toFixed(1)}%`;
  console.log(`Payments in the pool      ${plan.total} USD`);
  console.log(
    `Dealer needed, by pairs   ${plan.dealer_volume_pair_netting} USD (${share(plan.dealer_volume_pair_netting)})`,
  );
  console.log(
    `Dealer needed, by pool    ${plan.dealer_volume} USD (${share(plan.dealer_volume)})`,
  );
  console.log(`Dealer cost, one by one   ${plan.dealer_cost_alone} USD`);
  console.log(`Dealer cost, by pool      ${plan.dealer_cost} USD`);
  for (const payment of plan.payments)
    console.log(
      `  ${payment.id.padEnd(10)} fee ${payment.fee.padStart(7)}   alone ${payment.fee_alone}`,
    );
}
