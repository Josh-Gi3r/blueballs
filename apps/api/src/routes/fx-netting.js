/** Multi-currency netting plan: what a set of payments settles between
 * themselves, what is left for a dealer, and what each payment pays.
 * Stateless: nothing is stored, reserved or moved. */
import {
  route,
  ApiError,
  toMinor,
  fromMinor,
  BANK_API_MODE,
} from "../kernel.js";
import { planNetting } from "../../../../packages/fx-liquidity/src/index.js";
import { EXACT_MID } from "../exact-rates.js";
import { STABLECOINS } from "../assets.js";

const REPORTING = "USD";
const DEFAULT_COST_BPS = 10;
const own = (object, key) =>
  object && Object.hasOwn(object, key) ? object[key] : undefined;

function invalid(field, message) {
  return new ApiError("validation-error", 400, message, [
    { field, message, code: "invalid" },
  ]);
}

function suppliedRate(code, text) {
  const match = /^(\d{1,12})(?:\.(\d{1,12}))?$/.exec(text);
  const digits = match && BigInt(match[1] + (match[2] ?? ""));
  if (!digits)
    throw invalid(`rates.${code}`, `rates.${code} must be a positive decimal`);
  return {
    usd_per_unit: text,
    source: "request",
    valueNumerator: digits,
    valueDenominator: 10n ** BigInt((match[2] ?? "").length),
  };
}

function referenceRate(code) {
  if (BANK_API_MODE === "production" && code !== REPORTING) return null;
  const fiat = own(STABLECOINS, code)?.peg ?? code;
  const micros = own(EXACT_MID, fiat);
  if (!micros) return null;
  return {
    usd_per_unit: fromMinor(micros, 6),
    source: "reference",
    valueNumerator: micros,
    valueDenominator: 1_000_000n,
  };
}

function currencyEntry(code, { rates, dealer_cost_bps: costs }) {
  const supplied = own(rates, code);
  const rate =
    supplied === undefined ? referenceRate(code) : suppliedRate(code, supplied);
  if (!rate)
    throw invalid(
      `rates.${code}`,
      `Supply rates.${code}: the value of one ${code} in ${REPORTING}`,
    );
  const bps = own(costs, code) ?? (code === REPORTING ? 0 : DEFAULT_COST_BPS);
  const dealerCost = Math.round(bps * 100);
  if (Math.abs(bps * 100 - dealerCost) > 1e-6)
    throw invalid(
      `dealer_cost_bps.${code}`,
      `dealer_cost_bps.${code} allows two decimal places`,
    );
  return { ...rate, bps, dealerCost };
}

route(
  "POST",
  "/v2/fx/netting",
  ({ body }) => {
    const payments = body.payments.map((payment, index) => ({
      id: payment.id ?? String(index + 1),
      from: payment.from,
      to: payment.to,
      amount: toMinor(payment.amount),
    }));
    const codes = [
      ...new Set(payments.flatMap(({ from, to }) => [from, to])),
    ].sort();
    const currencies = Object.fromEntries(
      codes.map((code) => [code, currencyEntry(code, body)]),
    );

    let plan;
    try {
      plan = planNetting({ payments, currencies });
    } catch (error) {
      if (error instanceof RangeError || error instanceof TypeError)
        throw invalid("payments", error.message);
      throw error;
    }

    return {
      object: "fx.netting_plan",
      reporting_currency: REPORTING,
      total: fromMinor(plan.gross),
      dealer_volume: fromMinor(plan.dealerVolume),
      dealer_volume_pair_netting: fromMinor(plan.pairwiseDealerVolume),
      dealer_cost: fromMinor(plan.dealerCost),
      dealer_cost_alone: fromMinor(plan.dealerCostAlone),
      positions: plan.positions.map(({ currency, net }) => ({
        currency,
        net: fromMinor(net),
      })),
      trades: plan.trades.map(({ sell, buy, value }) => ({
        sell,
        buy,
        value: fromMinor(value),
      })),
      loops: plan.loops.map(({ currencies: loop, value }) => ({
        currencies: loop,
        value: fromMinor(value),
      })),
      payments: plan.payments.map((payment) => ({
        id: payment.id,
        from: payment.from,
        to: payment.to,
        amount: fromMinor(payment.amount),
        value: fromMinor(payment.value),
        receives: fromMinor(payment.payout),
        fee: fromMinor(payment.fee),
        fee_alone: fromMinor(payment.alone),
      })),
      currencies: codes.map((currency) => ({
        currency,
        usd_per_unit: currencies[currency].usd_per_unit,
        rate_source: currencies[currency].source,
        dealer_cost_bps: currencies[currency].bps,
      })),
      note: "Values and fees are in the reporting currency. A negative fee is paid to the payment for the balance it brings. Fees add up to dealer_cost exactly.",
    };
  },
  { public: true },
);
