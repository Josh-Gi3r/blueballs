import { dollars, share, type Plan } from "./model.ts";

const LONGEST = 6_000;

/** The payments travel after the #, so the browser never sends them to a server. */
export function toHash(text: string, cost: string): string | null {
  const bytes = new TextEncoder().encode(text.trim());
  const packed = btoa(String.fromCharCode(...bytes.slice(0, LONGEST)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return bytes.length > LONGEST
    ? null
    : `#pay=${packed}&bps=${encodeURIComponent(cost)}`;
}

export function fromHash(hash: string): { text: string; cost: string } | null {
  const values = new URLSearchParams(hash.slice(1));
  const packed = values.get("pay");
  if (!packed || packed.length > LONGEST * 1.4) return null;
  try {
    const raw = atob(packed.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const cost = values.get("bps") ?? "";
    return { text, cost: /^\d{1,4}(\.\d{1,2})?$/.test(cost) ? cost : "10" };
  } catch {
    return null;
  }
}

const STYLES = [
  "fill",
  "stroke",
  "stroke-linecap",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
];

/** The ring on the page, drawn as it looks before or after netting. */
async function ring(live: SVGSVGElement, netted: boolean) {
  const copy = live.cloneNode(true) as SVGSVGElement;
  const from = live.querySelectorAll("*");
  copy.querySelectorAll<SVGElement>("*").forEach((node, i) => {
    const style = getComputedStyle(from[i]!);
    for (const name of STYLES)
      node.style.setProperty(name, style.getPropertyValue(name));
  });
  copy.querySelectorAll<SVGElement>(".fxc-flow").forEach((flow) => {
    if (flow.classList.contains("fxc-flow-trade") !== netted) flow.remove();
  });
  copy.querySelectorAll(".fxc-hit").forEach((hit) => hit.remove());
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", "900");
  copy.setAttribute("height", "900");
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return image;
}

/** A 1200 by 675 picture, drawn at twice the size. */
export async function picture(live: SVGSVGElement, plan: Plan) {
  const canvas = document.createElement("canvas");
  canvas.width = 2400;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1200, 675);
  const write = (text: string, x: number, y: number, font: string) => {
    ctx.font = `${font} Archivo, system-ui, sans-serif`;
    ctx.fillText(text, x, y);
  };
  ctx.fillStyle = "#07144f";
  write(
    `${share(plan.dealerVolume, plan.gross)} of the value still needs a dealer`,
    48,
    72,
    "700 40px",
  );
  write(
    `Before: ${dollars(plan.gross)} in ${plan.payments.length} payments`,
    48,
    124,
    "600 22px",
  );
  write(
    `After: ${dollars(plan.dealerVolume)} in ${plan.trades.length} ${plan.trades.length === 1 ? "trade" : "trades"}`,
    640,
    124,
    "600 22px",
  );
  const [before, after] = await Promise.all([
    ring(live, false),
    ring(live, true),
  ]);
  ctx.drawImage(before, 48, 136, 480, 480);
  ctx.drawImage(after, 640, 136, 480, 480);
  ctx.fillStyle = "#4a5470";
  write(
    "Payments in different currencies settle one another first.",
    48,
    645,
    "400 18px",
  );
  ctx.textAlign = "right";
  write("blueballs.tech/fx/check", 1152, 645, "600 18px");
  return new Promise<Blob>((done, fail) =>
    canvas.toBlob((blob) =>
      blob ? done(blob) : fail(new Error("No picture")),
    ),
  );
}
