import { planNetting } from "../../packages/fx-liquidity/src/netting.js";

/** European Central Bank reference rates for 24 December 2026, units per US
 * dollar, read through frankfurter.dev. */
export const RATES_DATE = "24 December 2026";
const PER_DOLLAR: Record<string, string> = {
  USD: "1",
  AUD: "1.5345",
  BRL: "5.6492",
  CAD: "1.4364",
  CHF: "0.8648",
  CNY: "6.6791",
  CZK: "22.901",
  DKK: "6.9891",
  EUR: "0.93502",
  GBP: "0.78278",
  HKD: "7.8378",
  HUF: "341.82",
  IDR: "18429",
  ILS: "3.3028",
  INR: "92.89",
  ISK: "126.98",
  JPY: "161.95",
  KRW: "1334.75",
  MXN: "19.9364",
  MYR: "4.159",
  NOK: "9.971",
  NZD: "1.8565",
  PHP: "64.105",
  PLN: "4.1368",
  RON: "5.0013",
  SEK: "10.5077",
  SGD: "1.2991",
  THB: "33.91",
  TRY: "51.604",
  ZAR: "17.7504",
};
export const CURRENCIES = Object.keys(PER_DOLLAR);

export const EXAMPLE = `EUR, SGD, 420000, Supplier invoices
SGD, PHP, 510000, Payroll Manila
PHP, EUR, 21500000, Export receipts
GBP, EUR, 260000, Subsidiary funding
EUR, BRL, 180000, Contractors
BRL, USD, 1450000, Marketplace payouts
USD, GBP, 240000, Software revenue
USD, SGD, 150000, Treasury top-up
SGD, EUR, 95000, Refunds
GBP, PHP, 60000, Remittances`;

export type Entry = { id: string; from: string; to: string; amount: bigint };
export type ReadLines = { entries: Entry[]; problems: string[] };

const LINE =
  /^"?([a-z]{3})"?[\s,;>→-]+"?([a-z]{3})"?[\s,;]+"?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?"?(?:[\s,;]+(.*))?$/i;

export function readLines(text: string): ReadLines {
  const entries: Entry[] = [];
  const problems: string[] = [];
  const used = new Set<string>();
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const match = LINE.exec(line);
    if (!match) {
      // A heading row from a spreadsheet is not a mistake.
      if (index > 0 || /\d/.test(line)) problems.push(`Line ${index + 1}`);
      return;
    }
    const from = match[1]!.toUpperCase();
    const to = match[2]!.toUpperCase();
    const amount = BigInt(
      match[3]!.replaceAll(",", "") + (match[4] ?? "").padEnd(2, "0"),
    );
    const unknown = [from, to].find((code) => !(code in PER_DOLLAR));
    if (unknown || from === to || amount === 0n) {
      problems.push(
        `Line ${index + 1}${unknown ? ` (no rate for ${unknown})` : ""}`,
      );
      return;
    }
    const name = match[5]?.replaceAll('"', "").trim() || `Payment ${index + 1}`;
    let id = name;
    for (let copy = 2; used.has(id); copy += 1) id = `${name} (${copy})`;
    used.add(id);
    entries.push({ id, from, to, amount });
  });
  return { entries, problems };
}

export function plan(entries: Entry[], costBps: number) {
  const codes = new Set(entries.flatMap(({ from, to }) => [from, to]));
  const currencies = Object.fromEntries(
    [...codes].map((code) => {
      const [whole, decimals = ""] = PER_DOLLAR[code]!.split(".");
      return [
        code,
        {
          valueNumerator: 10n ** BigInt(decimals.length),
          valueDenominator: BigInt(whole! + decimals),
          dealerCost: code === "USD" ? 0 : Math.round(costBps * 100),
        },
      ];
    }),
  );
  return planNetting({ payments: entries, currencies });
}
export type Plan = ReturnType<typeof plan>;

/** Cents to a dollar figure. Display only. */
export function dollars(cents: bigint, digits = 0) {
  return (Number(cents) / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function units(minor: bigint) {
  return (Number(minor) / 100).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
}

/** Whole-number share, never rounded up to "all" or down to "none". */
export function share(part: bigint, whole: bigint) {
  if (whole === 0n || part === 0n) return "0%";
  if (part === whole) return "100%";
  const value = (Number(part) / Number(whole)) * 100;
  if (value < 1) return "under 1%";
  return `${Math.min(99, Math.round(value))}%`;
}
