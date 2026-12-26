import { useState } from "react";
import { dollars, type Plan } from "./model";

const SIZE = 560;
const CENTRE = SIZE / 2;
const RADIUS = 200;
const NODE = 34;

type Flow = { from: string; to: string; value: bigint };

function flowsOf(plan: Plan): Flow[] {
  const totals = new Map<string, Flow>();
  for (const { from, to, value } of plan.payments) {
    const key = `${from}${to}`;
    const flow = totals.get(key) ?? { from, to, value: 0n };
    flow.value += value;
    totals.set(key, flow);
  }
  return [...totals.values()];
}

/** Payments between currencies as arrows on a ring, before and after netting. */
export default function FlowRing({
  plan,
  netted,
}: {
  plan: Plan;
  netted: boolean;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  const codes = plan.positions.map(({ currency }) => currency);
  const at = new Map(
    codes.map((code, i) => {
      const angle = (i / codes.length) * Math.PI * 2 - Math.PI / 2;
      return [
        code,
        {
          x: CENTRE + RADIUS * Math.cos(angle),
          y: CENTRE + RADIUS * Math.sin(angle),
        },
      ];
    }),
  );
  const payments = flowsOf(plan);
  const trades = plan.trades.map(({ sell, buy, value }) => ({
    from: sell,
    to: buy,
    value,
  }));
  const largest = [...payments, ...trades].reduce(
    (most, { value }) => (value > most ? value : most),
    1n,
  );
  const width = (value: bigint) =>
    Math.max(2, (Number(value) / Number(largest)) * 16);

  const curve = ({ from, to, value }: Flow) => {
    const a = at.get(from)!;
    const b = at.get(to)!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = (b.y - a.y) / length;
    const ny = -(b.x - a.x) / length;
    const mx = (a.x + b.x) / 2 + nx * 34;
    const my = (a.y + b.y) / 2 + ny * 34;
    const pull = (p: { x: number; y: number }, gap: number) => {
      const d = Math.hypot(mx - p.x, my - p.y);
      return [p.x + ((mx - p.x) / d) * gap, p.y + ((my - p.y) / d) * gap];
    };
    const [sx, sy] = pull(a, NODE + 3);
    const [ex, ey] = pull(b, NODE + 9 + width(value) * 0.9);
    return `M${sx} ${sy}Q${mx} ${my} ${ex} ${ey}`;
  };

  const draw = (flows: Flow[], kind: "payment" | "trade", shown: boolean) =>
    flows.map((flow) => {
      const label = `${kind === "trade" ? "Trade" : "Pay"} ${flow.from} → ${flow.to}: ${dollars(flow.value)}`;
      const path = curve(flow);
      return (
        <g
          key={`${kind}${flow.from}${flow.to}`}
          className={`fxc-flow fxc-flow-${kind}${shown ? " is-shown" : ""}`}
          onPointerEnter={() => setFocus(label)}
          onPointerLeave={() => setFocus(null)}
        >
          <path
            className="fxc-line"
            d={path}
            strokeWidth={width(flow.value)}
            markerEnd={`url(#fxc-${kind})`}
          />
          <path className="fxc-hit" d={path} />
        </g>
      );
    });

  return (
    <figure className="fxc-ring">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={
          netted
            ? `After netting, ${plan.trades.length} trades remain, worth ${dollars(plan.dealerVolume)}`
            : `${plan.payments.length} payments worth ${dollars(plan.gross)} between ${codes.length} currencies`
        }
      >
        <defs>
          {(["payment", "trade"] as const).map((kind) => (
            <marker
              key={kind}
              id={`fxc-${kind}`}
              className={`fxc-head-${kind}`}
              viewBox="0 0 10 10"
              refX="4"
              refY="5"
              markerWidth="2.4"
              markerHeight="2.4"
              orient="auto"
            >
              <path d="M0 0 10 5 0 10z" />
            </marker>
          ))}
        </defs>
        {draw(payments, "payment", !netted)}
        {draw(trades, "trade", netted)}
        {plan.positions.map(({ currency, net }) => {
          const { x, y } = at.get(currency)!;
          const open = netted && net !== 0n;
          return (
            <g
              key={currency}
              className={`fxc-node${open ? " is-open" : ""}`}
              transform={`translate(${x} ${y})`}
            >
              <circle r={NODE} />
              <text dy="0.35em">{currency}</text>
            </g>
          );
        })}
      </svg>
      <figcaption aria-live="polite">
        {focus ??
          (netted
            ? plan.trades.length
              ? "What is left for a dealer. Arrow width shows value."
              : "Everything cancelled. Nothing is left to trade."
            : "Every payment, from the currency sent to the currency received. Arrow width shows value.")}
      </figcaption>
    </figure>
  );
}
