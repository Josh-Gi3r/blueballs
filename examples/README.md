# Examples

Complete scripts that use only the public API. The test suite runs each one, so they stay correct.

Start the stack with `pnpm dev`, then run:

| Script | What it does |
| --- | --- |
| `node examples/banking-quickstart.mjs http://localhost:5290` | Creates a customer and two accounts, adds test money and converts USD to EUR |
| `node examples/fx-netting.mjs http://localhost:5290` | Settles three currency payments against one another and prices the remainder |

Each script also works against the hosted sandbox. Replace the address with `https://blueballs.tech`.

Built something others could learn from? [Share it in the showcase](../SHOWCASE.md).
