import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { API_BASE } from "../api";
import { BrandLockup } from "../Brand";
import {
  CURRENCIES,
  EXAMPLE,
  dollars,
  plan as planPayments,
  readLines,
  share,
} from "../fx-check/model";
import { createScene } from "./scene";
import "./next.css";

const GITHUB = "https://github.com/Josh-Gi3r/blueballs";

const PLACES = [
  {
    id: "market",
    name: "Market traders",
    title: "A bank for the night market",
    body: "Take QR payments, see the day's takings, and move some into savings before you go home.",
  },
  {
    id: "campus",
    name: "Students",
    title: "A bank for a whole campus",
    body: "Give every student an account and a card, with limits that suit a first budget.",
  },
  {
    id: "studio",
    name: "Freelancers",
    title: "A bank for people who invoice abroad",
    body: "Hold several currencies, send a payment link, and set tax money aside as it arrives.",
  },
  {
    id: "farm",
    name: "Co-operatives",
    title: "A bank the members run",
    body: "Share one account, ask two people to approve big payments, and lend to each other.",
  },
  {
    id: "port",
    name: "Exporters",
    title: "A bank for trade",
    body: "Pay suppliers in one currency, get paid in another, and trade only what doesn't cancel.",
  },
];

const LAYERS = [
  {
    name: "Cards",
    body: "Issue virtual and physical card records, set limits, and test approvals, refunds and disputes.",
    call: "POST /v2/cards",
  },
  {
    name: "Accounts and payments",
    body: "Open accounts in seven currencies, take QR payments and send transfers on six configured rails.",
    call: "POST /v2/transfers",
  },
  {
    name: "Currency exchange",
    body: "Quote, reserve and settle exchanges, or net a whole pool of payments in one request.",
    call: "POST /v2/fx/netting",
  },
  {
    name: "Ledger",
    body: "Every movement posts as balanced debits and credits. Balances come from entries, never from guesses.",
    call: "GET /v2/ledger",
  },
  {
    name: "Your providers",
    body: "Connect the bank, card issuer and identity provider you choose. Swap one without rebuilding the rest.",
    call: "One adapter for each provider",
  },
];

const POOL = {
  payments: [
    { id: "suppliers", from: "EUR", to: "SGD", amount: "42000.00" },
    { id: "payroll", from: "SGD", to: "PHP", amount: "58000.00" },
    { id: "exports", from: "PHP", to: "EUR", amount: "2500000.00" },
  ],
  rates: { EUR: "1.08", SGD: "0.77", PHP: "0.017" },
};

const LINKS = (
  <>
    <a href="/products">Products</a>
    <a href="/fx">Exchange</a>
    <a href="/cards">Cards</a>
    <a href="/developers">Developers</a>
    <a href="/guides">Guides</a>
    <a href={GITHUB}>GitHub</a>
  </>
);

function Stage() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const scene = useRef<ReturnType<typeof createScene>>();
  const [text, setText] = useState(EXAMPLE);
  const [netted, setNetted] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [arrived, setArrived] = useState(false);
  const [broken, setBroken] = useState(false);
  const entries = useMemo(() => readLines(text).entries, [text]);
  const plan = useMemo(() => planPayments(entries, 10), [entries]);

  useEffect(() => {
    const node = root.current!;
    try {
      scene.current = createScene(canvas.current!, (place) => {
        for (const [code, label] of labels.current) {
          const { x, y } = place(code);
          label.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
        }
      });
    } catch {
      setBroken(true);
      return;
    }
    const onScroll = () => {
      const stage = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.95)));
      scene.current?.setStage(stage);
      node.style.setProperty("--stage", stage.toFixed(3));
      if (stage > 0.96) setArrived(true);
    };
    const onMove = (event: PointerEvent) =>
      scene.current?.point(
        (event.clientX / innerWidth) * 2 - 1,
        1 - (event.clientY / innerHeight) * 2,
      );
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("pointermove", onMove);
      scene.current?.dispose();
      scene.current = undefined;
    };
  }, []);

  useEffect(() => scene.current?.setPlan(plan), [plan]);
  useEffect(() => scene.current?.setNetted(netted), [netted]);
  useEffect(() => {
    if (!arrived) return;
    const timer = setTimeout(() => setNetted(true), 2600);
    return () => clearTimeout(timer);
  }, [arrived]);

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [from, to, amount] = ["from", "to", "amount"].map((name) =>
      String(form.get(name)),
    );
    const next = `${from}, ${to}, ${amount}, Your payment`;
    if (!readLines(next).entries.length) return;
    setNetted(false);
    setText((current) => `${current}\n${next}`);
    setTimeout(() => setNetted(true), 2200);
  };

  const position = plan.positions.find(({ currency }) => currency === chosen);
  const drag = useRef<number | null>(null);

  return (
    <section className="nx-stage" ref={root} data-broken={broken}>
      <div className="nx-view">
        <canvas
          ref={canvas}
          aria-label="Currencies as blue balls, with payments moving between them"
          role="img"
          onPointerDown={(event) => {
            drag.current = event.clientX;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (drag.current === null) return;
            scene.current?.spin((drag.current - event.clientX) * 0.006);
            drag.current = event.clientX;
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        <div
          className="nx-labels"
          data-live={arrived}
          onPointerEnter={() => scene.current?.hold(true)}
          onPointerLeave={() => scene.current?.hold(false)}
          onFocus={() => scene.current?.hold(true)}
          onBlur={() => scene.current?.hold(false)}
        >
          {plan.positions.map(({ currency, net }) => (
            <button
              type="button"
              key={currency}
              ref={(node) => {
                if (node) labels.current.set(currency, node);
                else labels.current.delete(currency);
              }}
              data-settled={netted && net === 0n}
              aria-pressed={chosen === currency}
              onClick={() =>
                setChosen((now) => (now === currency ? null : currency))
              }
            >
              {currency}
            </button>
          ))}
        </div>
      </div>

      <div className="nx-hero">
        <h1>Build a bank you own.</h1>
        <p>
          Open-source accounts, cards and currency exchange. Its engine settles
          payments against each other, so less money goes to dealers.
        </p>
        <div className="nx-row">
          <a className="nx-button" href="#net">
            Watch it work
          </a>
          <a className="nx-button nx-quiet" href="/sandbox">
            Open the sandbox
          </a>
        </div>
      </div>

      <div className="nx-net" id="net">
        <h2>
          {plan.payments.length} payments.{" "}
          {plan.trades.length === 0
            ? "Nothing left to trade."
            : `Only ${share(plan.dealerVolume, plan.gross)} needs a dealer.`}
        </h2>
        <div className="nx-toggle" role="group" aria-label="How they settle">
          <button
            type="button"
            aria-pressed={!netted}
            onClick={() => setNetted(false)}
          >
            One by one
          </button>
          <button
            type="button"
            aria-pressed={netted}
            onClick={() => setNetted(true)}
          >
            Net them
          </button>
        </div>
        <div className="nx-total" data-netted={netted}>
          <strong>{dollars(netted ? plan.dealerVolume : plan.gross)}</strong>
          <span>
            {netted
              ? `left for a dealer, out of ${dollars(plan.gross)}`
              : "sent to dealers, one payment at a time"}
          </span>
        </div>
        <p className="nx-hint" aria-live="polite">
          {position
            ? position.net === 0n
              ? `${position.currency} balances. Nothing to trade.`
              : `${position.currency} is ${position.net > 0n ? "over" : "short"} by ${dollars(position.net > 0n ? position.net : -position.net)} after netting.`
            : "Drag to turn. Press a currency to see where it ends up."}
        </p>
        <form onSubmit={add}>
          <label>
            From
            <select name="from" defaultValue="SGD">
              {CURRENCIES.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
          <label>
            To
            <select name="to" defaultValue="GBP">
              {CURRENCIES.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
          <label>
            Amount
            <input name="amount" inputMode="decimal" defaultValue="170000" />
          </label>
          <button className="nx-button">Add it</button>
        </form>
        <small>
          Example payments. <a href="/fx/check">Paste your own list</a>, and it
          stays in your browser.
        </small>
      </div>
    </section>
  );
}

function Places() {
  const [place, setPlace] = useState(0);
  return (
    <section className="nx-places" aria-label="Who you could build for">
      {PLACES.map(({ id }, i) => (
        <img
          key={id}
          src={`/next/${id}.webp`}
          alt=""
          loading="lazy"
          data-on={i === place}
        />
      ))}
      <div className="nx-place-text" key={place}>
        <h2>{PLACES[place]!.title}</h2>
        <p>{PLACES[place]!.body}</p>
        <a className="nx-button nx-white" href="/sandbox">
          Design it in the sandbox
        </a>
      </div>
      <div className="nx-tabs" role="group" aria-label="Choose a community">
        {PLACES.map(({ id, name }, i) => (
          <button
            type="button"
            key={id}
            aria-pressed={i === place}
            onClick={() => setPlace(i)}
          >
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

function Plate({ index }: { index: number }) {
  if (index === 0)
    return (
      <div className="nx-pl-card">
        <i />
        <b>4417 •••• •••• 2086</b>
        <span>Amara Lindqvist</span>
      </div>
    );
  if (index === 1)
    return (
      <div className="nx-pl-rows">
        {[
          ["EUR", "8,214.60"],
          ["SGD", "3,071.15"],
          ["USD", "12,480.00"],
        ].map(([code, amount]) => (
          <p key={code}>
            <span>{code}</span>
            <b>{amount}</b>
          </p>
        ))}
      </div>
    );
  if (index === 2)
    return (
      <svg viewBox="0 0 200 120" className="nx-pl-ring">
        <path d="M100 22 160 96H40Z" />
        {[
          [100, 22],
          [160, 96],
          [40, 96],
        ].map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r="15" />
        ))}
      </svg>
    );
  if (index === 3)
    return (
      <div className="nx-pl-rows">
        {[
          ["Debit customer", "100.00"],
          ["Credit exchange", "100.00"],
          ["Difference", "0.00"],
        ].map(([name, amount]) => (
          <p key={name}>
            <span>{name}</span>
            <b>{amount}</b>
          </p>
        ))}
      </div>
    );
  return (
    <div className="nx-pl-sockets">
      {["Bank", "Card issuer", "Identity", "Dealer"].map((name) => (
        <span key={name}>{name}</span>
      ))}
    </div>
  );
}

function Stack() {
  const root = useRef<HTMLElement>(null);
  const [layer, setLayer] = useState(2);
  useEffect(() => {
    const node = root.current!;
    const onScroll = () => {
      const { top } = node.getBoundingClientRect();
      const open = Math.min(1, Math.max(0, 1 - top / (innerHeight * 0.75)));
      node.style.setProperty("--open", open.toFixed(3));
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  return (
    <section className="nx-stack" ref={root}>
      <div className="nx-iso" aria-hidden="true">
        {LAYERS.map(({ name }, i) => (
          <div
            key={name}
            className="nx-plate"
            data-on={i === layer}
            style={
              {
                "--i": LAYERS.length - 1 - i,
                zIndex: LAYERS.length - i,
              } as React.CSSProperties
            }
            onClick={() => setLayer(i)}
          >
            <Plate index={i} />
          </div>
        ))}
      </div>
      <div className="nx-stack-text">
        <h2>Take it apart. Every layer is yours.</h2>
        {LAYERS.map(({ name, body, call }, i) => (
          <div className="nx-layer" key={name} data-on={i === layer}>
            <button
              type="button"
              aria-expanded={i === layer}
              onClick={() => setLayer(i)}
            >
              {name}
            </button>
            {i === layer && (
              <p>
                {body}
                <code>{call}</code>
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Live() {
  const [state, setState] = useState<
    | { step: "idle" | "busy" | "failed" }
    | { step: "done"; ms: number; body: Record<string, unknown> }
  >({ step: "idle" });
  const run = async () => {
    setState({ step: "busy" });
    const from = performance.now();
    try {
      const response = await fetch(`${API_BASE}/v2/fx/netting`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(POOL),
      });
      if (!response.ok) throw new Error();
      setState({
        step: "done",
        body: await response.json(),
        ms: Math.round(performance.now() - from),
      });
    } catch {
      setState({ step: "failed" });
    }
  };
  return (
    <section className="nx-live">
      <div>
        <h2>Ask the engine yourself.</h2>
        <p>
          Three payments, no key, no sign-up. The answer comes from the running
          API, and nothing is stored.
        </p>
        <button
          type="button"
          className="nx-button"
          disabled={state.step === "busy"}
          onClick={run}
        >
          {state.step === "busy" ? "Asking" : "Send the request"}
        </button>
        <pre className="nx-clone">
          {`git clone ${GITHUB}.git\ncd blueballs\npnpm install --frozen-lockfile\npnpm dev`}
        </pre>
        <p className="nx-hint">Or run all of it on your own computer.</p>
      </div>
      <pre className="nx-answer" aria-live="polite">
        {state.step === "done"
          ? `Answered in ${state.ms} ms\n\n${JSON.stringify(state.body, null, 2)}`
          : state.step === "failed"
            ? "The API did not answer. Try again in a moment."
            : `POST /v2/fx/netting\n\n${JSON.stringify(POOL, null, 2)}`}
      </pre>
    </section>
  );
}

export default function NextHome() {
  return (
    <main className="nx">
      <header className="nx-top">
        <BrandLockup />
        <nav aria-label="Main">{LINKS}</nav>
        <a className="nx-button" href="/sandbox">
          Sandbox
        </a>
        <details className="nx-menu">
          <summary>Menu</summary>
          <nav aria-label="Main, small screens">{LINKS}</nav>
        </details>
      </header>
      <Stage />
      <Places />
      <Stack />
      <Live />
      <footer className="nx-foot">
        <BrandLockup inverse />
        <p>
          MIT licensed. Blueballs is software, not a bank. Pictures made with
          AI.
        </p>
        <nav aria-label="More">
          <a href="/ecosystem">Providers</a>
          <a href="/blueprint">Blueprints</a>
          <a href="/proof">Proof</a>
          <a href="/contact">Build with us</a>
        </nav>
      </footer>
    </main>
  );
}
