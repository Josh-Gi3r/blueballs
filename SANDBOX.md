# Sandbox Builder

The Blueballs Builder turns a financial-product brief into a tenant-owned test
environment. It is a working sandbox flow, not a wait-list screen and not an
arbitrary code generator.

Open `http://localhost:5280/sandbox` after starting the repository with
`pnpm dev`. Every stage of the journey runs there. Builder chat is the one
exception — it is served by the site Worker because it routes to a stateful
Cloudflare Agent, so run `pnpm preview:cloudflare` for the whole stack, or fill
the brief form directly.

## Product journey

1. **Brief** — name the product, describe its users, then choose markets,
   currencies, capabilities, rails and a simple brand direction. The Builder
   Agent can turn that conversation into the structured form.
2. **Blueprint** — inspect the structured product surface, provider model,
   commercial plan and protected-core boundary before anything is provisioned.
3. **Build** — create three approved test identities, up to nine currency
   accounts and exact opening balances for the authenticated tenant.
4. **Test** — send a simulated payment. The debit and offsetting credit pass
   through the same double-entry ledger used by the banking API.
5. **Launch** — connect deployment-owned identity, sponsor-bank, card, wallet,
   payment and compliance providers. This step is deliberately not automated by
   the public sandbox.

Projects, test users, accounts, balances and payment history survive API runtime
restarts. A direct project URL resumes the same environment for the same tenant.
Another tenant receives `404`, not a resource-existence disclosure.

## Builder API

All routes require a tenant sandbox key created through `/v2/auth/signup`.
Public keys expire after 24 hours by default and the browser keeps them only in
the current tab's `sessionStorage`.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/v2/builder/projects` | Validate a brief and create its blueprint |
| `GET` | `/v2/builder/projects` | List projects visible to the tenant |
| `GET` | `/v2/builder/projects/:id` | Resume one project |
| `PATCH` | `/v2/builder/projects/:id` | Revise an unprovisioned blueprint |
| `POST` | `/v2/builder/projects/:id/provision` | Provision deterministic test data once |
| `POST` | `/v2/builder/projects/:id/test-payments` | Settle a test payment through the ledger |
| `POST` | `/v2/builder-agent/chat` | Ask the Builder Agent to draft or refine the blueprint · site Worker |

The generated banking OpenAPI includes the request and response contracts for
the six project operations. The seventh, builder chat, is owned by the site
Worker because it routes to a stateful Cloudflare Agent — it answers under
`pnpm preview:cloudflare` and on the hosted sandbox, not under `pnpm dev`.

### Minimal API flow

```bash
BASE=http://localhost:5290
KEY=$(curl -sS -X POST "$BASE/v2/auth/signup" \
  -H 'content-type: application/json' \
  -d '{"email":"builder@example.test"}' | jq -r .key)

PROJECT=$(curl -sS -X POST "$BASE/v2/builder/projects" \
  -H "x-api-key: $KEY" \
  -H 'content-type: application/json' \
  -d '{
    "name":"Maker Bank",
    "brief":"Accounts and cards for independent designers in Singapore",
    "audience":"Independent designers and small studios",
    "markets":["SG"],
    "currencies":["SGD","USD","USDC"],
    "capabilities":["accounts","onboarding","transfers","cards","fx"],
    "rails":["paynow","wire"]
  }')

PROJECT_ID=$(printf '%s' "$PROJECT" | jq -r .id)
curl -sS -X POST "$BASE/v2/builder/projects/$PROJECT_ID/provision" \
  -H "x-api-key: $KEY"
```

## Trust boundary

The builder may configure product presentation, customer journeys, branding,
product rules and provider-adapter choices. It cannot directly set a balance,
write a ledger row, alter idempotency state, change transaction state or reserve
FX liquidity. Provisioning and test payments cross trusted server routes and
post balanced ledger legs.

The Builder Agent runs Google Gemma 4 26B through the Cloudflare Workers AI
binding, with GLM 4.7 Flash as its fallback. Its system context is generated from both repository OpenAPI contracts:
all 182 banking operations and the canonical FX node surface. Each sandbox key
gets a persistent Agents SDK conversation backed by its own Durable Object.
Model output is normalized to the builder's supported markets, currencies,
capabilities and rails before it can update the form. The browser receives no
model credential.

The reference deployment admits at most 10 chat requests per source per minute
and 20 per tenant per minute, then permits 30 model completions per tenant per
UTC day with an 800-token completion ceiling. Operators can lower those values
or disable Builder chat immediately with `BUILDER_AGENT_ENABLED=false`.

## Model configuration

Builder chat uses Cloudflare Workers AI. Self-hosters can replace the model
binding and model ID without changing the blueprint or project APIs.

Read [`SECURITY.md`](SECURITY.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md)
before extending the sandbox toward a production deployment, and
[`ROADMAP.md`](ROADMAP.md) for where it is going next.
