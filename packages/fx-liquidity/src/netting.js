/** Multi-currency netting with balance pricing.
 *
 * A pool of payments is settled together. What cancels between them needs no
 * dealer; only each currency's leftover is traded.
 *
 * Dealers charge s(c) to trade currency c against the reporting currency, so
 * the pool pays  C = sum of s(c) * |net(c)|.
 *
 * Every payment is charged  value * (side(from) - side(to)),  where
 * side(c) = s(c) when the pool has too much of c, -s(c) when it has too
 * little and 0 when it is level. Three properties follow:
 *
 *   1. The fees add up to C exactly, so the pool neither gains nor loses.
 *   2. No payment is charged more than trading alone, s(from) + s(to).
 *   3. Order and splitting do not matter: everyone sees the same prices.
 *
 * A payment that brings the pool closer to level has a negative fee: it is
 * paid for the balance it brings.
 *
 * Values and fees are integers in the smallest unit of the reporting
 * currency. Payouts are at the mid rate, rounded down; fees are separate.
 */

const COST_DENOMINATOR = 1_000_000n; // hundredths of a basis point
const MAX_PAYMENTS = 10_000;

const abs = (value) => (value < 0n ? -value : value);
const ceilDiv = (n, d) => (n > 0n ? (n + d - 1n) / d : n / d);
const floorDiv = (n, d) => (n < 0n ? -((-n + d - 1n) / d) : n / d);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function positive(value, name) {
  let parsed;
  try {
    parsed = BigInt(value);
  } catch {
    throw new TypeError(`${name} must be an integer`);
  }
  if (parsed <= 0n) throw new RangeError(`${name} must be positive`);
  return parsed;
}

function readCurrencies(currencies) {
  if (!currencies || typeof currencies !== "object")
    throw new TypeError("currencies required");
  const known = new Map();
  for (const [code, entry] of Object.entries(currencies)) {
    const cost = entry?.dealerCost;
    if (!Number.isSafeInteger(cost) || cost < 0 || cost >= 1_000_000)
      throw new RangeError(
        `${code} dealerCost must be 0 to 999999 hundredths of a basis point`,
      );
    known.set(code, {
      numerator: positive(entry.valueNumerator, `${code} valueNumerator`),
      denominator: positive(entry.valueDenominator, `${code} valueDenominator`),
      cost: BigInt(cost),
    });
  }
  return known;
}

function readPayments(payments, currencies) {
  if (!Array.isArray(payments) || payments.length === 0)
    throw new TypeError("payments must be a non-empty array");
  if (payments.length > MAX_PAYMENTS)
    throw new RangeError(`at most ${MAX_PAYMENTS} payments`);
  const seen = new Set();
  return payments.map((payment) => {
    const { id, from, to } = payment ?? {};
    if (typeof id !== "string" || !id) throw new TypeError("id required");
    if (seen.has(id)) throw new RangeError(`duplicate payment id ${id}`);
    seen.add(id);
    const source = currencies.get(from);
    const target = currencies.get(to);
    if (!source || !target)
      throw new RangeError(`${id} uses a currency with no rate`);
    if (from === to) throw new RangeError(`${id} must change currency`);
    const amount = positive(payment.amount, `${id} amount`);
    const value = (amount * source.numerator) / source.denominator;
    // Convert once: rounding to the reporting currency first would short the payee.
    const payout =
      (amount * source.numerator * target.denominator) /
      (source.denominator * target.numerator);
    if (value === 0n || payout === 0n)
      throw new RangeError(`${id} is too small to value`);
    return {
      id,
      from,
      to,
      amount,
      value,
      payout,
      alone: ceilDiv(value * (source.cost + target.cost), COST_DENOMINATOR),
    };
  });
}

/** Fees that add up to the dealers' cost exactly, to the smallest unit. */
function allocateFees(payments, side) {
  const shares = payments.map((payment) => {
    const exact =
      payment.value * (side.get(payment.from) - side.get(payment.to));
    const fee = floorDiv(exact, COST_DENOMINATOR);
    return { id: payment.id, exact, fee, rest: exact - fee * COST_DENOMINATOR };
  });
  const cost = ceilDiv(
    shares.reduce((total, share) => total + share.exact, 0n),
    COST_DENOMINATOR,
  );
  let left = cost - shares.reduce((total, share) => total + share.fee, 0n);
  const order = [...shares].sort((a, b) =>
    a.rest === b.rest ? byCode(a.id, b.id) : a.rest > b.rest ? -1 : 1,
  );
  for (const share of order) {
    if (left === 0n) break;
    share.fee += 1n;
    left -= 1n;
  }
  return { cost, fees: new Map(shares.map(({ id, fee }) => [id, fee])) };
}

/** Largest surplus against largest shortfall: at most one trade fewer than currencies. */
function dealerTrades(net) {
  const bySize = (a, b) =>
    a.value === b.value ? byCode(a.code, b.code) : a.value > b.value ? -1 : 1;
  const surplus = [];
  const short = [];
  for (const [code, value] of net) {
    if (value > 0n) surplus.push({ code, value });
    if (value < 0n) short.push({ code, value: -value });
  }
  const trades = [];
  while (surplus.length) {
    surplus.sort(bySize);
    short.sort(bySize);
    const [sell] = surplus;
    const [buy] = short;
    const value = sell.value < buy.value ? sell.value : buy.value;
    trades.push({ sell: sell.code, buy: buy.code, value });
    sell.value -= value;
    buy.value -= value;
    if (sell.value === 0n) surplus.shift();
    if (buy.value === 0n) short.shift();
  }
  return trades;
}

/** The shortest closed loop through a start currency, or null. */
function loopFrom(start, flows, codes) {
  const cameFrom = new Map();
  const queue = [start];
  for (const at of queue) {
    for (const next of codes) {
      if (!((flows.get(at)?.get(next) ?? 0n) > 0n)) continue;
      if (next === start) {
        const loop = [at];
        while (loop[0] !== start) loop.unshift(cameFrom.get(loop[0]));
        return loop;
      }
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, at);
      queue.push(next);
    }
  }
  return null;
}

/** Loops of payments that settle one another completely, shortest first. */
function cancellingLoops(flows, codes) {
  const loops = [];
  const open = new Set(codes);
  while (open.size) {
    let best = null;
    for (const code of open) {
      const loop = loopFrom(code, flows, codes);
      if (!loop) open.delete(code);
      else if (!best || loop.length < best.length) best = loop;
      if (best?.length === 2) break;
    }
    if (!best) break;
    const legs = best.map((code, i) => [code, best[(i + 1) % best.length]]);
    const value = legs
      .map(([from, to]) => flows.get(from).get(to))
      .reduce((least, flow) => (flow < least ? flow : least));
    for (const [from, to] of legs)
      flows.get(from).set(to, flows.get(from).get(to) - value);
    loops.push({ currencies: best, value });
  }
  return loops;
}

/**
 * @param {object} input
 * @param {{id: string, from: string, to: string, amount: bigint | string}[]} input.payments
 *   Amounts in the smallest unit of `from`.
 * @param {Record<string, {valueNumerator: bigint | string, valueDenominator: bigint | string, dealerCost: number}>} input.currencies
 *   Reporting-currency units per smallest unit, and the dealer's cost in
 *   hundredths of a basis point.
 * @returns {{
 *   gross: bigint, dealerVolume: bigint, pairwiseDealerVolume: bigint,
 *   dealerCost: bigint, dealerCostAlone: bigint,
 *   positions: {currency: string, net: bigint}[],
 *   trades: {sell: string, buy: string, value: bigint}[],
 *   loops: {currencies: string[], value: bigint}[],
 *   payments: {id: string, from: string, to: string, amount: bigint, value: bigint, payout: bigint, alone: bigint, fee: bigint}[],
 * }}
 */
export function planNetting({ payments: input, currencies: table }) {
  const currencies = readCurrencies(table);
  const payments = readPayments(input, currencies);
  const codes = [
    ...new Set(payments.flatMap(({ from, to }) => [from, to])),
  ].sort(byCode);

  const net = new Map(codes.map((code) => [code, 0n]));
  const flows = new Map(codes.map((code) => [code, new Map()]));
  let gross = 0n;
  let alone = 0n;
  for (const { from, to, value, alone: fee } of payments) {
    net.set(from, net.get(from) + value);
    net.set(to, net.get(to) - value);
    flows.get(from).set(to, (flows.get(from).get(to) ?? 0n) + value);
    gross += value;
    alone += fee;
  }

  let pairwise = 0n;
  codes.forEach((a, i) =>
    codes.slice(i + 1).forEach((b) => {
      pairwise += abs(
        (flows.get(a).get(b) ?? 0n) - (flows.get(b).get(a) ?? 0n),
      );
    }),
  );

  const side = new Map(
    codes.map((code) => {
      const { cost } = currencies.get(code);
      const position = net.get(code);
      return [code, position > 0n ? cost : position < 0n ? -cost : 0n];
    }),
  );
  const { cost, fees } = allocateFees(payments, side);
  const trades = dealerTrades(net);

  return {
    gross,
    dealerVolume: trades.reduce((total, trade) => total + trade.value, 0n),
    pairwiseDealerVolume: pairwise,
    dealerCost: cost,
    dealerCostAlone: alone,
    positions: codes.map((currency) => ({ currency, net: net.get(currency) })),
    trades,
    loops: cancellingLoops(flows, codes),
    payments: payments.map((payment) => ({
      ...payment,
      fee: fees.get(payment.id),
    })),
  };
}
