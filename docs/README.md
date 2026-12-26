# Documentation map

Every Blueballs document, grouped by what you are trying to do. New here? Start with [Get started](GETTING-STARTED.md). Words you do not know are in the [glossary](GLOSSARY.md).

## Build a product

| Read | To |
| --- | --- |
| [Get started](GETTING-STARTED.md) | Run the stack and settle a test payment |
| [Examples](../examples/README.md) | Run complete scripts against the API |
| [Builder guides](https://blueballs.tech/guides) | Follow one task at a time with commands you can copy |
| [Sandbox Builder](../SANDBOX.md) | Turn a brief into a working test product |
| [Banking API](../apps/api/README.md) | Run and configure the banking service |
| [API conventions](../spec/conventions.md) | Learn the rules every endpoint follows |
| [API standards](API-STANDARDS.md) | Design a new endpoint |
| [Operation modes](OPERATION-MODES.md) | See which operations run in sandbox and in production |

## Connect providers

| Read | To |
| --- | --- |
| [Provider gateway](PROVIDER-GATEWAY.md) | Send work to a bank, card, custody or identity provider |
| [Provider inbound](PROVIDER-INBOUND.md) | Accept signed settlement messages from a provider |
| [Provider conformance](PROVIDER-CONFORMANCE.md) | Prove an adapter behaves correctly |
| [Adapter standard](ADAPTER-STANDARD.md) | Describe what an adapter can do |
| [Provider inclusion policy](partners/README.md) | Understand how companies are listed |

## Build or run an FX market

| Read | To |
| --- | --- |
| [How netting works](FX-NETTING.md) | Settle payments against one another across currencies |
| [FX node](../apps/fx-node/README.md) | Run the FX service |
| [FX SDK](../packages/fx-sdk/README.md) | Call it from JavaScript |
| [Scope](../spec/fx/SCOPE.md) and [architecture](../spec/fx/ARCHITECTURE.md) | See the parts and how they fit |
| [Public reference](../spec/fx/PUBLIC-REFERENCE.md) | Trace one BRL to EUR trade from page to settlement |
| [Market service](../spec/fx/MARKET-SERVICE.md) | Store and match private orders |
| [Pricing and risk](../spec/fx/PRICING-RISK.md) | Set spreads and limits |
| [Liquidity routing](../spec/fx/LIQUIDITY-ROUTING.md) | Choose and reserve the best route |
| [Policy authorization](../spec/fx/POLICY-AUTHORIZATION.md) | Decide who may trade what |
| [Fiat settlement](../spec/fx/FIAT-SETTLEMENT.md) | Confirm bank money before a trade completes |
| [Schemas](../spec/fx/SCHEMAS.md), [state machines](../spec/fx/STATE-MACHINES.md) and [runtime API](../spec/fx/API-RUNTIME.md) | Implement against exact contracts |
| [Production adapters](../spec/fx/ADAPTERS.md) | Plug in your own market, bank and execution |
| [Simulator](../spec/fx/SIMULATOR.md) | Test the engine under stress |
| [Invariants](../spec/fx/INVARIANTS.md) and [threat model](../spec/fx/THREAT-MODEL.md) | Review its safety |
| [Production checklist](../spec/fx/PRODUCTION-CHECKLIST.md) | Prepare a deployment |
| [Contract deployment](../packages/fx-contracts/DEPLOYMENT.md) and [controlled proof](../spec/fx/CONTROLLED-PROOF.md) | Deploy and exercise the settlement contracts |
| [Design rationale](../spec/fx-architecture.md) and [migration](../spec/fx/LEGACY-MIGRATION.md) | Understand earlier decisions |

## Operate Blueballs

| Read | To |
| --- | --- |
| [Architecture](../ARCHITECTURE.md) | See the whole system |
| [Operations guide](../OPERATIONS.md) | Configure, deploy, back up and restore |
| [Runbook](OPERATIONS.md) | Handle day-to-day work and incidents |
| [Production standard](PRODUCTION-OPERATIONS.md) | Set recovery targets and drills |
| [Deployment parity](../DEPLOYMENT.md) | Prove every service runs the same commit |
| [Access control](IAM.md) | Manage keys, people and approvals |
| [Scaling](SCALING.md) | Grow beyond one instance |

## Check our work

| Read | To |
| --- | --- |
| [Live proof](https://blueballs.tech/proof) | See which commit is running now |
| [Engineering assurance](../PRODUCTION-HARDENING.md) | See what is tested and how |
| [Testing](../TESTING.md) | Run any part of the test suite |
| [Load and chaos](LOAD-CHAOS.md) | Test under pressure and restarts |
| [Security verification](SECURITY-VERIFICATION.md) | Run the security checks |
| [Security policy](../SECURITY.md) | Report a vulnerability privately |
| [Third-party notices](../THIRD_PARTY_NOTICES.md) | Review licences |

## Take part

| Read | To |
| --- | --- |
| [Contributing](../CONTRIBUTING.md) | Make your first change |
| [Showcase](../SHOWCASE.md) | Share what you built |
| [Vision](../VISION.md) and [roadmap](../ROADMAP.md) | See where Blueballs is going |
| [Governance](../GOVERNANCE.md) and [code of conduct](../CODE_OF_CONDUCT.md) | Learn how decisions are made |
| [Proposal template](rfcs/0000-template.md) | Propose a large change |
| [Support](../SUPPORT.md) | Get help |
| [Changelog](../CHANGELOG.md) and release notes for [v0.3.0](releases/v0.3.0.md) and [v0.2.0](releases/v0.2.0.md) | See what changed |
| [Release process](../RELEASE.md) | Publish a version |
| [Visual assets](assets/README.md) and [FX page source](../src/fx/README.md) | Update screenshots and the FX page |
