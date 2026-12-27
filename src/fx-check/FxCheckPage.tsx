import { useEffect, useMemo, useRef, useState } from "react";
import FlowRing from "./FlowRing";
import {
  CURRENCIES,
  EXAMPLE,
  RATES_DATE,
  dollars,
  plan as planPayments,
  readLines,
  share,
  units,
} from "./model";
import { fromHash, picture, toHash } from "./share";
import "./fx-check.css";

const SOURCE =
  "https://github.com/Josh-Gi3r/blueballs/blob/main/packages/fx-liquidity/src/netting.js";
const REQUEST = `curl https://blueballs.tech/v2/fx/netting \\
  -H 'content-type: application/json' \\
  -d '{
    "payments": [
      {"from": "EUR", "to": "SGD", "amount": "420000.00"},
      {"from": "SGD", "to": "PHP", "amount": "510000.00"},
      {"from": "PHP", "to": "EUR", "amount": "21500000.00"}
    ],
    "rates": {"PHP": "0.0156"}
  }'`;
const ROWS = 12;

export default function FxCheckPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [opened] = useState(() => fromHash(window.location.hash));
  const [text, setText] = useState(opened?.text ?? EXAMPLE);
  const [cost, setCost] = useState(opened?.cost ?? "10");
  const [shared, setShared] = useState("");
  const drawing = useRef<HTMLDivElement>(null);
  const [netted, setNetted] = useState(false);
  const [all, setAll] = useState(false);

  const { entries, problems } = useMemo(() => readLines(text), [text]);
  const costBps = Number(cost);
  const costValid = cost.trim() !== "" && costBps >= 0 && costBps <= 1000;
  const result = useMemo(() => {
    if (!entries.length || !costValid) return null;
    try {
      return { plan: planPayments(entries, costBps), error: null };
    } catch (error) {
      return { plan: null, error: (error as Error).message };
    }
  }, [entries, costBps, costValid]);
  const plan = result?.plan ?? null;

  useEffect(() => {
    setNetted(false);
    const timer = window.setTimeout(() => setNetted(true), 1_800);
    return () => window.clearTimeout(timer);
  }, [text]);
  useEffect(() => setShared(""), [text, cost]);

  const copyLink = async () => {
    const hash = toHash(text, cost);
    if (!hash) return setShared("Too many payments for a link.");
    const link = `${window.location.origin}/fx/check${hash}`;
    try {
      await navigator.clipboard.writeText(link);
      setShared("Link copied. It contains these payments.");
    } catch {
      window.history.replaceState(null, "", link);
      setShared("The link is in the address bar. It contains these payments.");
    }
  };
  const savePicture = async () => {
    const svg = drawing.current?.querySelector("svg");
    if (!svg || !plan) return;
    try {
      const url = URL.createObjectURL(await picture(svg, plan));
      const link = document.createElement("a");
      link.href = url;
      link.download = "fx-netting.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setShared("Picture saved. It shows currencies and totals, not names.");
    } catch {
      setShared("The picture could not be made in this browser.");
    }
  };

  const rows = plan ? (all ? plan.payments : plan.payments.slice(0, ROWS)) : [];

  return (
    <main className="fxc-page">
      <section className="fxc-work">
        <div className="fxc-input">
          <label htmlFor="fxc-payments">
            Payments
            <small>
              One per line: from, to, amount, name.{" "}
              {text === EXAMPLE
                ? "These are examples."
                : text === opened?.text
                  ? "These came with the link."
                  : ""}
            </small>
          </label>
          <textarea
            id="fxc-payments"
            spellCheck={false}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {problems.length > 0 && (
            <p className="fxc-problem" role="status">
              Not counted: {problems.slice(0, 5).join(", ")}
              {problems.length > 5 ? ` and ${problems.length - 5} more` : ""}.
            </p>
          )}
          <label htmlFor="fxc-cost" className="fxc-cost">
            <span>
              Dealer cost per currency
              <small>Your own figure, in basis points against the dollar</small>
            </span>
            <input
              id="fxc-cost"
              inputMode="decimal"
              value={cost}
              aria-invalid={!costValid}
              onChange={(event) => setCost(event.target.value)}
            />
          </label>
          <p className="fxc-private">
            The calculation runs in this page. Your payments are not sent
            anywhere.
          </p>
          <div className="fxc-actions">
            <button type="button" onClick={() => setText("")}>
              Clear
            </button>
            <button type="button" onClick={() => setText(EXAMPLE)}>
              Use the examples
            </button>
          </div>
        </div>

        <div className="fxc-result" ref={drawing}>
          {plan ? (
            <>
              <div className="fxc-toggle" role="group" aria-label="View">
                <button
                  type="button"
                  aria-pressed={!netted}
                  onClick={() => setNetted(false)}
                >
                  Before
                </button>
                <button
                  type="button"
                  aria-pressed={netted}
                  onClick={() => setNetted(true)}
                >
                  After netting
                </button>
              </div>
              <FlowRing plan={plan} netted={netted} />
              <div className="fxc-actions">
                <button type="button" onClick={copyLink}>
                  Copy link to this result
                </button>
                <button type="button" onClick={savePicture}>
                  Save picture
                </button>
              </div>
              <p className="fxc-shared" role="status">
                {shared}
              </p>
            </>
          ) : (
            <p className="fxc-empty">
              {result?.error ??
                (costValid
                  ? "Add a payment to see the result."
                  : "Enter a dealer cost between 0 and 1000 basis points.")}
            </p>
          )}
        </div>
      </section>

      {plan && (
        <>
          <section className="fxc-numbers" aria-label="Result">
            <div className="fxc-lead">
              <b>{share(plan.dealerVolume, plan.gross)}</b>
              <span>
                of the value still needs a dealer: {dollars(plan.dealerVolume)}{" "}
                out of {dollars(plan.gross)}
              </span>
            </div>
            <div>
              <b>{share(plan.pairwiseDealerVolume, plan.gross)}</b>
              <span>if only matching pairs of currencies were cancelled</span>
            </div>
            <div>
              <b>{dollars(plan.dealerCost)}</b>
              <span>
                total dealer cost, instead of {dollars(plan.dealerCostAlone)}{" "}
                one by one
              </span>
            </div>
          </section>

          <section className="fxc-panel">
            <h2>What each payment pays</h2>
            <p>
              A payment that adds to the leftover pays for it. A payment that
              shrinks the leftover is paid. The total is the dealer&rsquo;s
              cost, to the cent.
            </p>
            <div className="fxc-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Payment</th>
                    <th scope="col">Sends</th>
                    <th scope="col">Receives</th>
                    <th scope="col">Alone</th>
                    <th scope="col">In the pool</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">{row.id}</th>
                      <td>
                        {units(row.amount)} {row.from}
                      </td>
                      <td>
                        {units(row.payout)} {row.to}
                      </td>
                      <td>{dollars(row.alone, 2)}</td>
                      <td>
                        {row.fee < 0n
                          ? `is paid ${dollars(-row.fee, 2)}`
                          : dollars(row.fee, 2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td />
                    <td />
                    <td>{dollars(plan.dealerCostAlone, 2)}</td>
                    <td>{dollars(plan.dealerCost, 2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {plan.payments.length > ROWS && (
              <button
                type="button"
                className="fxc-more"
                onClick={() => setAll((value) => !value)}
              >
                {all ? "Show fewer" : `Show all ${plan.payments.length}`}
              </button>
            )}
          </section>

          <section className="fxc-split">
            <div className="fxc-panel">
              <h2>Payments that settle each other</h2>
              {plan.loops.length ? (
                <ul className="fxc-list">
                  {plan.loops.slice(0, 8).map((loop) => (
                    <li key={loop.currencies.join() + String(loop.value)}>
                      <span>
                        {[...loop.currencies, loop.currencies[0]].join(" → ")}
                      </span>
                      <b>{dollars(loop.value)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No closed loop in this set.</p>
              )}
            </div>
            <div className="fxc-panel">
              <h2>Trades left for a dealer</h2>
              {plan.trades.length ? (
                <ul className="fxc-list">
                  {plan.trades.map((trade) => (
                    <li key={trade.sell + trade.buy}>
                      <span>
                        Sell {trade.sell}, buy {trade.buy}
                      </span>
                      <b>{dollars(trade.value)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>None. Every currency is level.</p>
              )}
            </div>
          </section>
        </>
      )}

      <section className="fxc-panel">
        <h2>Three guarantees</h2>
        <ol className="fxc-guarantees">
          <li>
            <b>The pool breaks even.</b> Fees add up to the dealer&rsquo;s cost
            exactly.
          </li>
          <li>
            <b>No one pays more than trading alone.</b> Joining can only match
            or lower a payment&rsquo;s cost.
          </li>
          <li>
            <b>Everyone sees the same prices.</b> Arriving first or splitting a
            payment gives no better rate.
          </li>
        </ol>
        <p>
          How much cancels depends on the payments. When most of them run one
          way, most of the value still needs a dealer. The test suite checks the
          guarantees on 3,000 random sets of payments. Payments in a set settle
          together, so each one waits for the set to close. Rates here are
          European Central Bank reference rates for {RATES_DATE}, covering{" "}
          {CURRENCIES.length} currencies.
        </p>
      </section>

      <section className="fxc-api">
        <div>
          <h2>Run it on your own payments, from code.</h2>
          <p>One request, no key. Nothing is stored and no money moves.</p>
          <div className="fxc-actions">
            <a href={SOURCE}>Read the engine</a>
            <button type="button" onClick={() => onNavigate("/developers")}>
              See the API
            </button>
          </div>
        </div>
        <pre>{REQUEST}</pre>
      </section>
    </main>
  );
}
