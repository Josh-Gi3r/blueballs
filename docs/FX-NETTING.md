# How multi-currency netting works

Netting settles payments against one another and trades only what is left. Blueballs does this across every currency in a pool at once, and prices each payment by its effect on the remainder.

- **Try it:** [blueballs.tech/fx/check](https://blueballs.tech/fx/check)
- **Call it:** `POST /v2/fx/netting`, with no key
- **Read it:** [`netting.js`](../packages/fx-liquidity/src/netting.js) and its [tests](../packages/fx-liquidity/test/netting.test.js)

## Why pairs are not enough

Matching by pair cancels EUR to SGD only against SGD to EUR. Most payments have no exact opposite.

| Payment | From | To | Value |
| --- | --- | --- | --- |
| Suppliers | EUR | SGD | $45,360 |
| Payroll | SGD | PHP | $44,660 |
| Exports | PHP | EUR | $42,500 |

No pair matches, so a dealer would handle all $132,520. As one pool, each currency is paid in almost as much as it is paid out. The remainder is $2,860.

## The method

1. Value every payment in one reporting currency.
2. Add up what each currency receives and pays. The difference is its position.
3. Trade only the positions. This takes at most one trade fewer than the number of currencies.

## The price

Every payment is charged:

```text
value × (side(from) − side(to))
```

`side(c)` is the dealer's cost for currency `c`. It is positive when the pool holds too much of that currency, negative when it holds too little and zero when it is level.

A payment that adds to the remainder pays for it. A payment that shrinks it has a negative fee, so it is paid. In the example, suppliers pay $90.72, payroll pays nothing, exports receive $85.00, and the dealer's cost is the $5.72 between them.

## What always holds

- **Fees equal the dealer's cost.** The pool neither gains nor loses.
- **No payment pays more than it would alone.**
- **Order and splitting change nothing.** Arriving first or sending two halves gives the same price.

The test suite checks all three on 3,000 random pools with exact integer arithmetic.

## Request

```bash
curl -s https://blueballs.tech/v2/fx/netting \
  -H "content-type: application/json" \
  -d '{
    "payments": [
      { "id": "suppliers", "from": "EUR", "to": "SGD", "amount": "42000.00" },
      { "id": "payroll", "from": "SGD", "to": "PHP", "amount": "58000.00" },
      { "id": "exports", "from": "PHP", "to": "EUR", "amount": "2500000.00" }
    ],
    "rates": { "EUR": "1.08", "SGD": "0.77", "PHP": "0.017" }
  }'
```

| Field | Meaning |
| --- | --- |
| `payments` | Up to 1,000 payments. Amounts are decimal strings in the `from` currency. |
| `rates` | The value of one unit of each currency in US dollars. Production deployments always supply their own. |
| `dealer_cost_bps` | What a dealer charges, in hundredths of a percent. The default is 10. |

The response gives each currency's `positions`, the `trades` to make, the `loops` that cancelled and the fee for every payment. The service stores nothing.

## Using it with real payments

The engine plans a settlement. The operator decides how it runs:

- **How long a pool stays open.** Longer pools cancel more and make people wait.
- **Which payments enter.** Admit only funded payments, because a missing one changes everyone's remainder.
- **Who carries the rate** until the remainder is traded.
- **Which dealer** fills the remainder.

How much cancels depends on the payments. Trade that flows both ways cancels well. One-way flows, such as most remittance corridors, cancel little.

## Related methods

Netting has a long history in foreign exchange, from bilateral agreements to multilateral settlement systems. Blueballs contributes an open, tested implementation that any institution can run, with prices that reward the payments that balance the pool.
