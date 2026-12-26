# Get started

Run Blueballs on your own machine, move test money and net a pool of currency payments. You need [Node.js 24.15 or newer in the 24 line](https://nodejs.org) and [pnpm 11.21 or newer](https://pnpm.io/installation). Everything here uses test data.

## 1. Start the stack

```bash
git clone https://github.com/Josh-Gi3r/blueballs.git
cd blueballs
pnpm install --frozen-lockfile
pnpm dev
```

| Service | Address |
| --- | --- |
| Website and Sandbox Builder | `http://localhost:5280` |
| Banking API | `http://localhost:5290/v2` |
| FX node | `http://localhost:8788` |

Leave it running and open a second terminal for the next steps.

## 2. Make a complete payment

```bash
node examples/banking-quickstart.mjs http://localhost:5290
```

The script creates a sandbox key, a business customer and two accounts, adds 500.00 USD, then converts 100.00 USD to EUR. It ends with:

```text
"settlement_status": "settled",
"balances": { "USD": "400.00", "EUR": "92.29" },
"usd_ledger_entries": 2
```

The balances come from ledger entries, and every entry has an equal and opposite one. [Read the script](../examples/banking-quickstart.mjs) to see each request.

## 3. Settle payments against one another

```bash
node examples/fx-netting.mjs http://localhost:5290
```

Three businesses pay EUR to SGD, SGD to PHP and PHP to EUR. No two payments match, but together they nearly cancel:

```text
Payments in the pool      132520.00 USD
Dealer needed, by pairs   132520.00 USD (100.0%)
Dealer needed, by pool    2860.00 USD (2.2%)
Dealer cost, one by one   265.04 USD
Dealer cost, by pool      5.72 USD
```

The amounts were chosen to cancel well. Payments that mostly run one way leave more for a dealer. [How netting works](FX-NETTING.md) explains the prices, and the [calculator](https://blueballs.tech/fx/check) runs the same engine on your own payments.

## 4. Choose where to go next

| You want to | Go to |
| --- | --- |
| Design a product without writing code | `http://localhost:5280/sandbox` |
| Follow a task with commands you can copy | [Builder guides](https://blueballs.tech/guides) |
| Call the API | [API reference](https://blueballs.tech/developers) or the [OpenAPI file](https://blueballs.tech/openapi.yaml) |
| Connect a bank, card or identity provider | [Provider gateway](PROVIDER-GATEWAY.md) |
| Run it for an institution | [Operations guide](../OPERATIONS.md) |
| Find anything else | [Documentation map](README.md) |

## If something does not start

| What you see | What to do |
| --- | --- |
| An error about the Node or pnpm version | Run `node --version` and `pnpm --version`. Node must be 24.15 or newer and below 25, and pnpm 11.21 or newer. |
| An error that a port is already in use | Another program is using 5280, 5290 or 8788. Stop it, or start one service with `pnpm dev:site`, `pnpm dev:api` or `pnpm dev:fx`. |
| `401` from the API | Send your sandbox key in the `x-api-key` header. Create one with `POST /v2/auth/signup`. |
| `400` naming a field or parameter | The API refuses names it does not know. The response lists each one. |
| You want an empty sandbox | Stop the stack, then delete `apps/api/blueballs.sqlite` and the `.data` folder. |

Still stuck? [Open an issue](https://github.com/Josh-Gi3r/blueballs/issues/new/choose) with the command, the output and your Node version.
