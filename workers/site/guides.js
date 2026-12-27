/**
 * Builder guides, served as complete HTML without the client application.
 *
 * Every request in `steps` is executed in order against the banking API by
 * apps/api/test/guides.test.js, so a published example always works.
 * `save` names the shell variable that keeps a value for later steps.
 * `open` marks a request that needs no key.
 */
import { FOOTER, NAV } from "../../src/site-links.js";
const SITE = "https://blueballs.tech";
const SOURCE = "https://github.com/Josh-Gi3r/blueballs";

const SIGNUP = {
  title: "Create a sandbox key",
  method: "POST",
  path: "/v2/auth/signup",
  body: { email: "you@example.com" },
  save: { KEY: "key" },
};
const customer = (type, name) => ({
  title: "Create and approve a test customer",
  method: "POST",
  path: "/v2/customers",
  body: { type, name },
  save: { CUSTOMER: "id" },
});
const APPROVE = {
  title: "Approve the customer",
  method: "POST",
  path: "/v2/customers/$CUSTOMER/verify",
};
const account = (currency, variable = "ACCOUNT") => ({
  title: `Open a ${currency} account`,
  method: "POST",
  path: "/v2/accounts",
  body: { customer: "$CUSTOMER", currency },
  save: { [variable]: "id" },
});
const credit = (amount, currency, variable = "ACCOUNT") => ({
  title: `Add ${amount} ${currency} of test money`,
  method: "POST",
  path: `/v2/accounts/$${variable}/credit`,
  body: { amount },
});

export const GUIDES = [
  {
    slug: "open-source-banking-api",
    photo: "studio",
    title: "Open-source banking API: what it does and how to run one",
    question: "What is an open-source banking API?",
    answer:
      "An open-source banking API is the software layer behind a financial product, with source code you can read, change and host. It handles customers, accounts, transfers, cards and the ledger. It does not hold a licence or move real money by itself. Banks, card issuers and payment companies connect behind it.",
    description:
      "What an open-source banking API covers, what still needs a licensed provider, and how to open an account with test money in a few requests.",
    updated: "2026-12-26",
    sections: [
      {
        heading: "What the software does, and what a provider does",
        table: {
          head: ["Job", "The software", "A licensed provider"],
          rows: [
            ["Customers", "Records, status and permissions", "Identity checks"],
            [
              "Accounts",
              "Balances and history on a ledger",
              "Holds the money and issues bank details",
            ],
            [
              "Transfers",
              "Rules, limits, status and retries",
              "Moves money on the payment network",
            ],
            [
              "Cards",
              "Controls, approvals and disputes",
              "Issues the card and connects to the network",
            ],
          ],
        },
        text: [
          "This split is the reason to own the software. Your product, your records and your customer experience stay in place when you add a provider or change one.",
        ],
      },
      {
        heading: "What to check before you choose one",
        list: [
          "The licence. Blueballs is MIT licensed, so commercial use and private changes are allowed.",
          "The ledger. Every balance should come from balanced entries, not a number that code can overwrite.",
          "Repeated requests. A retry after a timeout must not move money twice.",
          "Customer separation. One customer's key must never read another customer's records.",
          "Tests you can run yourself, on your own computer.",
        ],
      },
    ],
    stepsHeading: "Open an account and add test money",
    steps: [
      SIGNUP,
      customer("individual", "Ada Lovelace"),
      APPROVE,
      account("EUR"),
      credit("500.00", "EUR"),
      {
        title: "Read the account",
        method: "GET",
        path: "/v2/accounts/$ACCOUNT",
      },
    ],
    faq: [
      [
        "Is an open-source banking API free?",
        "The Blueballs code is free under the MIT licence. You pay for your own hosting and for the banks and providers you connect.",
      ],
      [
        "Can I launch a bank with it?",
        "You can build the product with it. Holding customer money or making payments usually needs your own licence or a licensed partner, and the rules depend on the country.",
      ],
      [
        "Does the hosted sandbox use real money?",
        "No. Accounts, balances and payments in the sandbox are test data.",
      ],
    ],
    related: ["neobank-tech-stack", "double-entry-ledger"],
  },
  {
    slug: "neobank-tech-stack",
    photo: "tower",
    title: "Neobank tech stack: the parts you need, and which to own",
    question: "What do you need to build a neobank?",
    answer:
      "A neobank needs seven parts: a customer app, onboarding and identity checks, accounts on a ledger, payment connections, cards, controls for fraud and permissions, and support tools. Most teams own the app, ledger and rules. They use licensed partners for holding money, identity checks, payment networks and card issuing.",
    description:
      "The seven parts of a neobank, which ones to own and which to connect, and how to turn a product idea into a working sandbox.",
    updated: "2026-12-26",
    sections: [
      {
        heading: "The seven parts",
        table: {
          head: ["Part", "What it decides", "Usual choice"],
          rows: [
            ["Customer app", "How the product feels", "Own"],
            [
              "Onboarding",
              "Who can open an account",
              "Own the steps, connect the checks",
            ],
            ["Ledger", "What every balance is, and why", "Own"],
            ["Payments", "How money enters and leaves", "Connect"],
            [
              "Cards",
              "Where customers can spend",
              "Connect the issuer, own the controls",
            ],
            [
              "Risk and permissions",
              "What is allowed, and who approves",
              "Own",
            ],
            [
              "Support and reporting",
              "How problems are found and fixed",
              "Own",
            ],
          ],
        },
      },
      {
        heading: "Start with one customer and one money flow",
        text: [
          "Pick a specific customer and the one thing they need to do. A freelancer who is paid in dollars and spends in Singapore dollars is a product. A bank for everyone is not.",
          "Build that flow from start to finish in a sandbox: sign up, receive money, exchange it, spend it. The flow tells you which providers you need, in which countries, before you sign a contract.",
        ],
      },
      {
        heading: "Questions to settle with a provider",
        list: [
          "Who holds the customer's money, and under which licence?",
          "Which countries, currencies and customer types are covered?",
          "How is a payment confirmed as final, and how is a failed one reported?",
          "What happens to customers and balances if you leave?",
        ],
      },
    ],
    stepsHeading: "Turn an idea into a working sandbox",
    steps: [
      SIGNUP,
      {
        title: "Describe the product",
        method: "POST",
        path: "/v2/builder/projects",
        body: {
          name: "Studio Bank",
          brief: "Accounts and payments for independent designers in Singapore",
          audience: "Independent designers",
          markets: ["SG"],
          currencies: ["SGD", "USD"],
          capabilities: ["accounts", "onboarding", "transfers"],
          rails: ["paynow"],
        },
        save: { PROJECT: "id" },
      },
      {
        title: "Create its test customers, accounts and balances",
        method: "POST",
        path: "/v2/builder/projects/$PROJECT/provision",
      },
    ],
    faq: [
      [
        "Does a neobank need its own banking licence?",
        "Not always. Many work with a licensed bank or payment institution. Which model is allowed depends on the country and on what the product does, so take legal advice before launch.",
      ],
      [
        "Which part should I build first?",
        "The ledger and one complete money flow. The app can change every week. A mistake in how balances are recorded is much harder to undo.",
      ],
    ],
    related: ["open-source-banking-api", "connect-payment-provider"],
  },
  {
    slug: "stablecoin-card-programme",
    photo: "cafe",
    title: "How a stablecoin card programme works, with API examples",
    question: "How does a stablecoin card work?",
    answer:
      "A stablecoin card lets someone spend a digital-dollar balance wherever the card network is accepted. When they pay, the card processor asks the programme to approve the amount. The programme checks the balance and the card's limits, holds the funds and replies. The shop is normally paid in its own currency.",
    description:
      "Who does what in a stablecoin card programme, what happens during a purchase, and how to test an approval and a dispute through an API.",
    updated: "2026-12-26",
    sections: [
      {
        heading: "Who does what",
        table: {
          head: ["Role", "Responsibility"],
          rows: [
            [
              "Card network",
              "Connects shops and issuers, and sets the scheme rules",
            ],
            ["Issuer", "The licensed company that issues the card"],
            ["Processor", "Carries approval requests and settlement files"],
            [
              "Wallet or custody provider",
              "Holds the stablecoins, or connects the customer's own wallet",
            ],
            [
              "Programme",
              "The product: balance, limits, rewards, support and records",
            ],
          ],
        },
        text: [
          "One company can fill several roles. Ask which company fills each one, because that decides who can freeze a card, return funds or change the terms.",
        ],
      },
      {
        heading: "Two ways to fund the purchase",
        list: [
          "Load first: the customer converts stablecoins into a card balance, then spends it. Approval is simple, but money sits in the card balance.",
          "Convert at purchase: stablecoins are sold when the customer pays. Funds stay in the wallet longer, but the approval must check the price and the balance within the network's time limit.",
        ],
      },
      {
        heading: "Where card products go wrong",
        list: [
          "Approving a payment without holding the funds, so the same balance is spent twice.",
          "Treating an approval as final. The settled amount can differ, for example with fuel, hotels and tips.",
          "Having no record that links an approval, its settlement and any later dispute.",
        ],
      },
    ],
    stepsHeading: "Test a purchase and a dispute",
    steps: [
      SIGNUP,
      customer("individual", "Ada Lovelace"),
      APPROVE,
      account("USDC"),
      credit("250.00", "USDC"),
      {
        title: "Issue a virtual card",
        method: "POST",
        path: "/v2/cards",
        body: { customer: "$CUSTOMER", account: "$ACCOUNT", type: "virtual" },
        save: { CARD: "id" },
      },
      {
        title: "Simulate a purchase",
        method: "POST",
        path: "/v2/cards/$CARD/authorisations",
        body: {
          amount: "12.00",
          merchant: { name: "Coffee Corner", mcc: "5812" },
        },
        save: { AUTHORISATION: "id" },
      },
      {
        title: "Approve it",
        method: "POST",
        path: "/v2/authorisations/$AUTHORISATION/approve",
      },
      {
        title: "Open a dispute",
        method: "POST",
        path: "/v2/disputes",
        body: {
          authorisation: "$AUTHORISATION",
          reason_code: "R10",
          description: "Customer does not recognise the payment",
        },
        save: { DISPUTE: "id" },
      },
      {
        title: "Add evidence",
        method: "POST",
        path: "/v2/disputes/$DISPUTE/evidence",
        body: { description: "Statement from the customer" },
      },
    ],
    faq: [
      [
        "Do shops need to accept stablecoins?",
        "No. The shop accepts an ordinary card payment. The stablecoin part happens between the customer and the card programme.",
      ],
      [
        "Can I issue real cards with the Blueballs sandbox?",
        "No. The sandbox simulates the card network. Real cards need a licensed issuer and a processor connected behind the same API.",
      ],
    ],
    related: ["double-entry-ledger", "connect-payment-provider"],
    external: {
      url: "https://nextcurrency.news/cards",
      text: "Compare stablecoin cards already on the market at NextCurrency, a publication run by the team behind Blueballs.",
    },
  },
  {
    slug: "double-entry-ledger",
    photo: "hall",
    title: "Double-entry ledger for fintech: how balances stay correct",
    question: "Why do financial products use a double-entry ledger?",
    answer:
      "A double-entry ledger records every movement of money as equal amounts leaving one account and entering another. Each transaction must add up to zero, so money cannot appear or vanish without an error showing. A balance is the sum of its entries, which means anyone can check how it was reached.",
    description:
      "How double-entry ledgers keep balances correct, the four rules that matter in code, and how to read the entries behind a payment.",
    updated: "2026-12-26",
    sections: [
      {
        heading: "One payment, two entries",
        table: {
          head: ["Account", "Amount"],
          rows: [
            ["Customer account", "−100.00 EUR"],
            ["Payment provider account", "+100.00 EUR"],
            ["Total", "0.00 EUR"],
          ],
        },
        text: [
          "A fee adds more lines to the same transaction. It never edits the first two.",
        ],
      },
      {
        heading: "Four rules that matter in code",
        list: [
          "Store money as whole numbers of the smallest unit. Ordinary decimal arithmetic in code can lose cents.",
          "Never edit or delete an entry. Correct a mistake with a new, opposite transaction.",
          "Give each instruction one identifier, so a repeated request returns the first result.",
          "Write all the entries of a transaction together, or none of them.",
        ],
      },
      {
        heading: "Matching the ledger to the bank",
        text: [
          "The ledger says what should be true. The bank or blockchain says what happened. Compare the two every day, and treat a difference as an open case with an owner. Do not adjust a balance to hide it.",
        ],
      },
    ],
    stepsHeading: "See the entries behind a payment",
    steps: [
      SIGNUP,
      customer("business", "Studio Supplies"),
      APPROVE,
      account("EUR"),
      credit("500.00", "EUR"),
      {
        title: "Send a payment",
        method: "POST",
        path: "/v2/transfers",
        body: { from: "$ACCOUNT", amount: "100.00", rail: "sepa_instant" },
      },
      {
        title: "Read the ledger entries",
        method: "GET",
        path: "/v2/ledger?account=$ACCOUNT",
      },
      {
        title: "Read the balance they add up to",
        method: "GET",
        path: "/v2/ledger/balances?account=$ACCOUNT",
      },
    ],
    faq: [
      [
        "Can I just store a balance column?",
        "You can keep one for speed, but it should be calculated from the entries and checked against them. On its own it cannot explain how a balance was reached.",
      ],
      [
        "Does a blockchain replace the ledger?",
        "No. A blockchain records token transfers. Your product still has to record fees, holds, bank money and which customer each amount belongs to.",
      ],
    ],
    related: ["open-source-banking-api", "stablecoin-fx"],
  },
  {
    slug: "stablecoin-fx",
    photo: "port",
    title: "Stablecoin FX: how exchange between digital currencies works",
    question: "What is stablecoin FX?",
    answer:
      "Stablecoin FX is currency exchange between tokens that follow different national currencies, such as USDC for US dollars and EURC for euros. A customer gives one token and receives the other at a quoted rate. The tokens can come from other customers, professional traders, an issuer or the operator's own funds.",
    description:
      "Where stablecoin exchange rates and liquidity come from, what makes a quote safe to act on, and how to price and fill a test swap.",
    updated: "2026-12-26",
    sections: [
      {
        heading: "What the customer's rate is made of",
        list: [
          "The reference rate between the two national currencies.",
          "The difference between each token's market price and one unit of its currency.",
          "The spread, which pays whoever supplies the tokens and carries the risk.",
          "Network fees, and any fee the product adds.",
        ],
        text: [
          "Show the rate, the fee and the amount received. A product that advertises no fee can still earn through the spread, so the amount received is the fairest comparison.",
        ],
      },
      {
        heading: "What makes a quote safe to act on",
        list: [
          "It has an expiry time.",
          "The tokens behind it are reserved, so two customers cannot use the same supply.",
          "The customer sets the least they will accept, and the trade is refused below it.",
          "Both sides complete, or neither does.",
          "One final result is recorded. A late or repeated message cannot change it.",
        ],
      },
    ],
    stepsHeading: "Price and fill a test swap",
    steps: [
      SIGNUP,
      customer("business", "Studio Supplies"),
      APPROVE,
      account("USDC", "DOLLARS"),
      account("EURC", "EUROS"),
      credit("1000.00", "USDC", "DOLLARS"),
      {
        title: "Ask for a price",
        method: "GET",
        path: "/v2/fx/price?from=USDC&to=EURC&size=100.00",
      },
      {
        title: "Swap, with the least you will accept",
        method: "POST",
        path: "/v2/fx/intents",
        body: {
          account: "$DOLLARS",
          receive_account: "$EUROS",
          from: "USDC",
          to: "EURC",
          amount: "100.00",
          min_receive: "80.00",
        },
      },
    ],
    faq: [
      [
        "Is one USDC always worth one US dollar?",
        "It is designed to be, and it can trade slightly above or below. A careful quote uses the token's market price instead of assuming exactly one.",
      ],
      [
        "Are the rates in the sandbox live?",
        "No. The sandbox uses fixed reference rates so that results can be repeated. A production deployment connects its own market data and liquidity.",
      ],
    ],
    related: ["fx-netting", "double-entry-ledger"],
  },
  {
    slug: "fx-netting",
    photo: "ferry",
    title: "FX netting: how payments in many currencies cancel out",
    question: "What is multi-currency netting?",
    answer:
      "Multi-currency netting settles a group of payments against one another and trades only what is left. A euro to Singapore dollar payment, a Singapore dollar to peso payment and a peso to euro payment can nearly cancel, although no two of them match. A dealer then handles the remainder instead of every payment.",
    description:
      "Why matching payments in pairs misses most savings, how a pool is priced fairly, and how to net three currency payments with one request.",
    updated: "2026-12-27",
    sections: [
      {
        heading: "Pairs compared with a pool",
        table: {
          head: [
            "Method",
            "What cancels",
            "Dealer needed in the example below",
          ],
          rows: [
            ["One by one", "Nothing", "$132,520"],
            [
              "By pair",
              "Only payments with an exact opposite, such as EUR to SGD against SGD to EUR",
              "$132,520",
            ],
            ["As one pool", "Any group whose currencies balance", "$2,860"],
          ],
        },
        text: [
          "The example was chosen to cancel well. Payments that mostly run one way leave much more for a dealer.",
        ],
      },
      {
        heading: "Who pays for the remainder",
        list: [
          "A payment that adds to the remainder pays for it.",
          "A payment that shrinks the remainder is paid.",
          "All fees together equal the dealer's cost exactly.",
          "No payment pays more than it would alone.",
          "Arriving first or splitting a payment changes nothing.",
        ],
      },
      {
        heading: "What an operator still decides",
        list: [
          "How long a pool stays open. Waiting cancels more and delays payments.",
          "Which payments enter. Only funded payments should count.",
          "Who carries the exchange rate until the remainder is traded.",
          "Which dealer trades the remainder.",
        ],
      },
    ],
    stepsHeading: "Net three payments with one request",
    steps: [
      {
        title: "Send the pool and read the plan",
        method: "POST",
        path: "/v2/fx/netting",
        open: true,
        body: {
          payments: [
            { id: "suppliers", from: "EUR", to: "SGD", amount: "42000.00" },
            { id: "payroll", from: "SGD", to: "PHP", amount: "58000.00" },
            { id: "exports", from: "PHP", to: "EUR", amount: "2500000.00" },
          ],
          rates: { EUR: "1.08", SGD: "0.77", PHP: "0.017" },
        },
      },
    ],
    faq: [
      [
        "Does netting remove the dealer?",
        "Only when every currency balances. Otherwise a dealer trades the remainder, which is usually smaller than the full amount.",
      ],
      [
        "Does Blueballs store the payments?",
        "No. The request returns a plan and keeps nothing. The calculator on this site runs entirely in your browser.",
      ],
      [
        "Which payments cancel well?",
        "Trade between countries that both import and export. Remittances mostly run one way, so little cancels.",
      ],
    ],
    external: {
      url: `${SITE}/fx/check`,
      text: "Try the netting calculator with your own payments",
    },
    related: ["stablecoin-fx", "double-entry-ledger"],
  },
  {
    slug: "connect-payment-provider",
    photo: "workshop",
    title: "How to connect a payment provider without locking in your product",
    question: "How do you connect a payment provider to a banking core?",
    answer:
      "Put an adapter between them. Your product asks for a job, such as sending a transfer, and the adapter turns it into the provider's own request. The adapter also turns the provider's reply into your own statuses. Only proof that the money settled should mark a payment as complete.",
    description:
      "A provider adapter's six jobs, what counts as proof for each type of provider, and how to handle a payment whose result is unknown.",
    updated: "2026-12-26",
    sections: [
      {
        heading: "What counts as proof",
        table: {
          head: ["Job", "Proof that it is finished"],
          rows: [
            ["Send a transfer", "The provider reports the funds as settled"],
            [
              "Issue a card",
              "A provider reference, processor token or valid last four digits",
            ],
            [
              "Issue receiving details",
              "A real receiving identifier from the provider",
            ],
            ["Check an identity", "Approved, declined or withdrawn"],
            ["Create a wallet", "A wallet address from the provider"],
          ],
        },
        text: [
          "These are the checks Blueballs applies. A successful web response only means the provider received the request. It does not mean the money moved.",
        ],
      },
      {
        heading: "The six jobs of an adapter",
        list: [
          "Sign in to the provider using secrets kept outside the code.",
          "Send the same identifier when it retries a request.",
          "Translate the provider's errors into your own.",
          "Check that incoming messages really came from the provider.",
          "Compare your records with the provider's, on a schedule.",
          "Remove customer data and secrets from logs.",
        ],
      },
      {
        heading: "When the result is unknown",
        text: [
          "A timeout is not a failure. The money may have moved. Mark the payment as unknown, ask the provider using the original identifier, and only then complete or cancel it. Sending a new payment is how customers get paid twice.",
        ],
      },
    ],
    stepsHeading: "Follow a payment through its statuses",
    steps: [
      SIGNUP,
      customer("business", "Studio Supplies"),
      APPROVE,
      account("USD"),
      credit("500.00", "USD"),
      {
        title: "Send a bank payment that settles later",
        method: "POST",
        path: "/v2/transfers",
        body: { from: "$ACCOUNT", amount: "10.00", rail: "ach" },
        save: { TRANSFER: "id" },
      },
      {
        title: "Read each step",
        method: "GET",
        path: "/v2/transfers/$TRANSFER/legs",
      },
      {
        title: "Cancel it before it settles, which returns the money",
        method: "POST",
        path: "/v2/transfers/$TRANSFER/cancel",
      },
    ],
    faq: [
      [
        "Can I use two providers for the same job?",
        "Yes. Each has its own adapter with the same interface, and your rules choose between them by country, currency or availability.",
      ],
      [
        "Which providers does Blueballs include?",
        "It includes the adapter interface, a simulated provider and the tests an adapter must pass. The provider directory lists companies to consider. You supply the contract and the credentials.",
      ],
    ],
    related: ["neobank-tech-stack", "double-entry-ledger"],
  },
];

const BY_PATH = new Map(
  GUIDES.map((guide) => [`/guides/${guide.slug}`, guide]),
);
export const GUIDE_PATHS = Object.freeze(["/guides", ...BY_PATH.keys()]);

const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** The shell command shown on the page. printf keeps escaped characters intact in every shell. */
export function stepCommand(step, base = SITE) {
  const parts = [`curl -s "${base}${step.path}"`];
  if (step.path !== "/v2/auth/signup" && !step.open)
    parts.push('-H "x-api-key: $KEY"');
  if (step.method === "POST") {
    parts.push('-H "content-type: application/json"');
    parts.push(
      `-d @- <<JSON\n${JSON.stringify(step.body ?? {}, null, 2)}\nJSON`,
    );
  }
  const command = parts.join(" \\\n  ");
  const [saved] = Object.entries(step.save ?? {});
  if (!saved) return command;
  return `${saved[0]}=$(${command}\n)\n${saved[0]}=$(printf %s "$${saved[0]}" | jq -r .${saved[1]})`;
}

const links = (list, current) =>
  list
    .map(
      ([label, href]) =>
        `<a href="${href}"${href === current ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");
const HEADER = `<header><a class="brand" href="/home"><img src="/blueballs-mark.svg" alt="" width="14" height="28">Blueballs</a><nav aria-label="Main">${links(NAV, "/guides")}</nav><a class="cta" href="/sandbox">Try the sandbox</a><details><summary><span>Menu</span><i aria-hidden="true"></i></summary><nav aria-label="Main, small screens">${links([...NAV, ["Try the sandbox", "/sandbox"]], "/guides")}</nav></details></header>`;
const FOOT = `<footer><p><b>Blueballs</b>Open-source software under the MIT licence. It is not a bank, and nothing here is legal or financial advice.</p>${FOOTER.map(([title, list]) => `<nav aria-label="${title}"><h2>${title}</h2>${links(list)}</nav>`).join("")}</footer>`;
const CHROME = `header{position:fixed;z-index:9;inset:16px 0 auto;width:min(1424px,100% - 32px);margin:0 auto;display:flex;align-items:center;gap:16px;padding:8px 8px 8px 24px;border-radius:30px;background:rgba(255,255,255,.94);backdrop-filter:blur(18px) saturate(1.5);box-shadow:0 8px 32px -12px rgba(7,20,79,.35)}header a{text-decoration:none;color:#07144F}.brand{display:flex;align-items:center;gap:9px;min-height:44px;font-weight:700;font-size:16px}header>nav{display:flex;justify-content:center;flex:1;white-space:nowrap}header>nav a{display:flex;align-items:center;min-height:44px;padding:0 clamp(8px,.85vw,13px);border-radius:99px;font-size:15.5px;font-weight:500}header nav a:hover{color:#0A4DFF}header [aria-current]{background:#E6ECFA}.cta{display:flex;align-items:center;min-height:44px;padding:0 20px;border-radius:99px;background:#07144F;color:#fff!important;font-size:15.5px;font-weight:600;white-space:nowrap}.cta:hover{background:#0A4DFF}details{display:none;margin-left:auto}summary{display:flex;align-items:center;min-height:44px;padding:0 20px;border-radius:99px;background:#E6ECFA;font-weight:600;font-size:16px;color:#07144F;cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}details nav{position:absolute;left:0;right:0;top:calc(100% + 6px);display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:12px;border-radius:28px;background:#fff;box-shadow:0 20px 40px -16px rgba(7,20,79,.35)}details nav a{padding:12px 16px;border-radius:99px;font-size:16px}footer{display:grid;grid-template-columns:2fr repeat(3,1fr);gap:32px;width:min(1360px,100% - 32px);margin:24px auto;padding:44px;border-radius:28px;background:#07144F;color:#C5CAD7;font-size:16px}footer p{max-width:34ch;margin:0}footer b{display:block;color:#fff;font-size:18px;margin-bottom:8px}footer nav{display:grid;align-content:start}footer h2{margin:0 0 6px;color:#C5CAD7;font-size:15px;font-weight:500;letter-spacing:0}footer a{padding:6px 0;color:#fff;text-decoration:none}footer a:hover{text-decoration:underline}@media(max-width:1280px){header>nav,header>.cta{display:none}details{display:block}}@media(max-width:1199px){summary{justify-content:center;width:44px;padding:0}summary span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}summary i{width:19px;height:12px;background:linear-gradient(#07144F 0 0) 0 0/100% 2px,linear-gradient(#07144F 0 0) 0 50%/100% 2px,linear-gradient(#07144F 0 0) 0 100%/100% 2px;background-repeat:no-repeat}details[open] summary i{height:19px;background:linear-gradient(#07144F 0 0) 50%/100% 2px,linear-gradient(#07144F 0 0) 50%/2px 100%;background-repeat:no-repeat;rotate:45deg}footer a{display:flex;align-items:center;min-height:44px;padding:0}pre{white-space:pre-wrap;overflow-wrap:anywhere}}@media(max-width:760px){footer{grid-template-columns:1fr 1fr;padding:30px 24px}footer p{grid-column:1/-1}}`;
const STYLE = `:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#E6ECFA;color:#2B3350;font:18px/1.65 Archivo,system-ui,sans-serif}a{color:#0647E8}a:focus-visible{outline:3px solid #0647E8;outline-offset:3px}h1,h2,h3{color:#07144F;line-height:1.12;letter-spacing:-.03em;text-wrap:balance}.hero{position:relative;display:grid;align-items:end;min-height:min(72vh,680px);overflow:hidden;background:#07144F;color:#fff}.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(7,20,79,.88),rgba(7,20,79,.05) 70%),linear-gradient(0deg,rgba(7,20,79,.7),transparent 45%)}.hero div{position:relative;z-index:1;width:min(1360px,100% - 64px);margin:0 auto;padding:130px 0 56px}.hero h1{max-width:18ch;margin:0;color:#fff;font-size:clamp(38px,4.8vw,70px);line-height:1;letter-spacing:-.045em}.hero p{max-width:54ch;margin:20px 0 0;font-size:19px;line-height:1.5}.hero a{color:#fff}.guide{width:min(920px,100% - 32px);margin:24px auto;padding:20px clamp(22px,6vw,72px) 56px;border-radius:28px;background:#fff}h2{font-size:32px;margin:48px 0 14px}h3{font-size:19px;letter-spacing:-.01em;margin:28px 0 8px}.answer{font-size:21px;line-height:1.55;color:#07144F}table{width:100%;border-collapse:collapse;font-size:17px}th,td{text-align:left;vertical-align:top;padding:12px 14px 12px 0;border-bottom:1px solid #DDE2EC}th{color:#07144F}.scroll{overflow-x:auto}pre{background:#07144F;color:#fff;border-radius:18px;padding:22px;overflow-x:auto;font:15px/1.6 "IBM Plex Mono",ui-monospace,monospace}li{margin:7px 0}.index{list-style:none;display:grid;grid-template-columns:repeat(12,1fr);gap:20px;width:min(1360px,100% - 32px);margin:24px auto;padding:0}.index li{grid-column:span 4;margin:0}.index li:nth-child(-n+4){grid-column:span 6}.index a{display:flex;flex-direction:column;height:100%;border-radius:28px;overflow:hidden;background:#fff;color:#2B3350;text-decoration:none}.index img{width:100%;height:210px;object-fit:cover}.index li:nth-child(-n+4) img{height:300px}.index span{padding:24px 28px 30px}.index b{display:block;margin-bottom:8px;color:#07144F;font-size:25px;line-height:1.15;letter-spacing:-.03em}.index a:hover b{color:#0A4DFF}${CHROME}@media(max-width:860px){.index li,.index li:nth-child(-n+4){grid-column:1/-1}.index li img,.index li:nth-child(-n+4) img{height:200px}.hero:after{background:linear-gradient(0deg,rgba(7,20,79,.94) 35%,rgba(7,20,79,.1) 90%)}.hero div{width:calc(100% - 40px);padding-bottom:36px}h2{font-size:27px}}@media(max-width:560px){thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}tr,td{display:block}tr{padding:16px 0;border-bottom:1px solid #DDE2EC}td{padding:0;border:0;margin-top:10px}td:first-child{margin:0;color:#07144F;font-size:19px;font-weight:600}td+td:before{content:attr(data-label);display:block;color:#5B6478;font-size:15px}}`;

function section({ heading, text = [], list, table }) {
  const id = heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `<section><h2 id="${id}">${esc(heading)}</h2>${
    table
      ? `<div class="scroll"><table><thead><tr>${table.head.map((cell) => `<th scope="col">${esc(cell)}</th>`).join("")}</tr></thead><tbody>${table.rows.map((row) => `<tr>${row.map((cell, column) => `<td data-label="${esc(table.head[column])}">${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : ""
  }${list ? `<ul>${list.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : ""}${text.map((paragraph) => `<p>${esc(paragraph)}</p>`).join("")}</section>`;
}

const dateLabel = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

const hero = (photo, title, line) =>
  `<section class="hero"><img src="/next/${photo}.webp" alt="" fetchpriority="high"><div><h1>${esc(title)}</h1><p>${line}</p></div></section>`;

function guideBody(guide) {
  return `<article class="guide"><h2 id="answer">${esc(guide.question)}</h2><p class="answer">${esc(guide.answer)}</p>
${guide.sections.map(section).join("\n")}
<section><h2 id="try-it">${esc(guide.stepsHeading)}</h2><p>These commands run against the free Blueballs sandbox, which uses test data only. You need <code>curl</code> and <code>jq</code>. Run them in order in one terminal.</p>${guide.steps.map((step, index) => `<h3>${index + 1}. ${esc(step.title)}</h3><pre tabindex="0"><code>${esc(stepCommand(step))}</code></pre>`).join("")}<p>Prefer a visual version? <a href="/sandbox">Build it in the sandbox</a>, or read the <a href="/developers">API reference</a>.</p></section>
<section><h2 id="questions">Common questions</h2>${guide.faq.map(([question, answer]) => `<h3>${esc(question)}</h3><p>${esc(answer)}</p>`).join("")}</section>
<section><h2 id="next">Read next</h2><ul>${guide.related.map((slug) => `<li><a href="/guides/${slug}">${esc(BY_PATH.get(`/guides/${slug}`).title)}</a></li>`).join("")}${guide.external ? `<li><a href="${guide.external.url}">${esc(guide.external.text)}</a></li>` : ""}<li><a href="${SOURCE}">Read the source code</a></li></ul></section></article>`;
}

const INDEX = {
  title: "Guides to building financial products",
  description:
    "Plain-English guides to banking APIs, ledgers, stablecoin cards, currency exchange and payment providers, with commands you can run.",
};

export function guideDocument(pathname) {
  const guide = BY_PATH.get(pathname);
  if (!guide && pathname !== "/guides") return null;
  const page = guide ?? INDEX;
  const url = SITE + pathname;
  const image = `${SITE}/social/${guide?.slug === "fx-netting" ? "netting" : "home"}.png`;
  const publisher = { "@type": "Organization", name: "Blueballs", url: SITE };
  const data = guide
    ? [
        {
          "@type": "TechArticle",
          headline: guide.title,
          description: guide.description,
          abstract: guide.answer,
          dateModified: guide.updated,
          mainEntityOfPage: url,
          image,
          author: publisher,
          publisher,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Guides",
              item: `${SITE}/guides`,
            },
            { "@type": "ListItem", position: 2, name: guide.title, item: url },
          ],
        },
      ]
    : [
        {
          "@type": "CollectionPage",
          name: INDEX.title,
          description: INDEX.description,
          url,
          hasPart: GUIDES.map((item) => ({
            "@type": "TechArticle",
            headline: item.title,
            url: `${SITE}/guides/${item.slug}`,
          })),
        },
      ];
  const body = guide
    ? hero(
        guide.photo,
        guide.title,
        `<a href="/guides">Guides</a>, updated <time datetime="${guide.updated}">${dateLabel(guide.updated)}</time>`,
      ) + guideBody(guide)
    : `${hero("farm", INDEX.title, esc(INDEX.description))}<ul class="index">${GUIDES.map((item) => `<li><a href="/guides/${item.slug}"><img src="/next/${item.photo}.webp" alt="" loading="lazy"><span><b>${esc(item.title)}</b>${esc(item.description)}</span></a></li>`).join("")}</ul>`;
  const title = esc(`${page.title} — Blueballs`);
  const description = esc(page.description);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${url}"><meta property="og:type" content="${guide ? "article" : "website"}"><meta property="og:site_name" content="Blueballs"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/blueballs-mark.svg" type="image/svg+xml"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700&amp;family=IBM+Plex+Mono&amp;display=swap"><style>${STYLE}</style><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": data }).replaceAll("<", "\\u003c")}</script></head><body>${HEADER}<main>${body}</main>${FOOT}</body></html>`;
}
