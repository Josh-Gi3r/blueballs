import * as THREE from "three";
import type { Plan } from "../fx-check/model";

type Flow = { from: string; to: string; value: number };
type Stream = {
  curve: THREE.QuadraticBezierCurve3;
  coins: THREE.InstancedMesh;
  line: THREE.Mesh;
  count: number;
  kind: "payment" | "trade";
  from: string;
  to: string;
};
type Ball = {
  code: string;
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>;
  mirror: THREE.Mesh;
  shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  radius: number;
  open: boolean;
  angle: number;
};

const GROUND = "#e6ecfa";
const LOGO_RADIUS = 1.3;
const RING = 2.75;
const TOP = new THREE.Color("#0a62ff");
const BOTTOM = new THREE.Color("#0836d6");
const SETTLED = new THREE.Color("#ffffff");
const LEFTOVER = "#ff5a36";
const FLAT = new THREE.Vector3(1, -1, 1);

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext("2d")!;
  const fade = pen.createRadialGradient(64, 64, 4, 64, 64, 64);
  fade.addColorStop(0, "rgba(4,14,66,.62)");
  fade.addColorStop(0.45, "rgba(4,14,66,.2)");
  fade.addColorStop(1, "rgba(4,14,66,0)");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** The logo's two balls, which roll apart into one ball per currency. */
export function createScene(
  canvas: HTMLCanvasElement,
  onFrame: (place: (code: string) => { x: number; y: number }) => void,
) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GROUND);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const world = new THREE.Group();
  scene.add(world);

  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(-5, 9, 6);
  scene.add(sun);

  const pmrem = new THREE.PMREMGenerator(renderer);
  new THREE.TextureLoader().load("/next/campus.webp", (texture) => {
    // Arriving after dispose, this would reset the canvas of the next scene.
    if (disposed) return texture.dispose();
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    scene.environment = pmrem.fromEquirectangular(texture).texture;
    texture.dispose();
    wake();
  });

  // Mirrored copies under a nearly opaque floor read as a polished surface.
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({
      color: GROUND,
      transparent: true,
      opacity: 0.86,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 1;
  scene.add(floor);

  const sphere = new THREE.SphereGeometry(1, 72, 48);
  const coin = new THREE.SphereGeometry(1, 14, 10);
  const plane = new THREE.PlaneGeometry(1, 1);
  const soft = shadowTexture();
  const paymentCoin = new THREE.MeshStandardMaterial({
    color: "#0b2a9c",
    roughness: 0.25,
  });
  const tradeCoin = new THREE.MeshStandardMaterial({
    color: LEFTOVER,
    roughness: 0.3,
    emissive: LEFTOVER,
    emissiveIntensity: 0.35,
  });

  let balls: Ball[] = [];
  let streams: Stream[] = [];
  let stage = 0;
  let netted = 0;
  let nettedGoal = 0;
  let turn = 0;
  let turnGoal = 0;
  let wide = true;
  let pointerX = 0;
  let pointerY = 0;
  let clock = 0;
  let drift = 0;
  let held = false;
  let last = 0;
  let frame = 0;
  let visible = true;
  let disposed = false;

  const centre = () => (wide ? 2.5 : 0);
  const seat = (ball: Ball, target = new THREE.Vector3()) =>
    target.set(
      centre() + Math.cos(ball.angle + turn) * RING,
      ball.radius,
      Math.sin(ball.angle + turn) * RING,
    );

  function clearStreams() {
    for (const { coins, line } of streams) {
      world.remove(coins, line);
      coins.dispose();
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    streams = [];
  }

  function addStreams(flows: Flow[], kind: Stream["kind"], largest: number) {
    for (const { from, to, value } of flows) {
      const count = Math.round(3 + 10 * (value / largest));
      const coins = new THREE.InstancedMesh(
        coin,
        kind === "trade" ? tradeCoin : paymentCoin,
        count,
      );
      coins.frustumCulled = false;
      const line = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({
          color: kind === "trade" ? LEFTOVER : "#3d63d8",
          transparent: true,
          toneMapped: false,
        }),
      );
      line.frustumCulled = false;
      world.add(coins, line);
      streams.push({
        curve: new THREE.QuadraticBezierCurve3(),
        coins,
        line,
        count,
        kind,
        from,
        to,
      });
    }
  }

  let drawnTurn = NaN;
  function shapeStreams() {
    if (drawnTurn === turn) return;
    drawnTurn = turn;
    const at = new Map(balls.map((ball) => [ball.code, ball]));
    for (const stream of streams) {
      const a = at.get(stream.from)!;
      const b = at.get(stream.to)!;
      const { v0, v1, v2 } = stream.curve;
      seat(a, v0).y += a.radius * 0.7;
      seat(b, v2).y += b.radius * 0.7;
      v1.addVectors(v0, v2).multiplyScalar(0.5);
      // Bow to one side so opposite payments between two currencies stay apart.
      const dx = v2.x - v0.x;
      const dz = v2.z - v0.z;
      v1.x += -dz * 0.16;
      v1.z += dx * 0.16;
      v1.y += 0.9 + Math.hypot(dx, dz) * 0.42;
      stream.line.geometry.dispose();
      stream.line.geometry = new THREE.TubeGeometry(
        stream.curve,
        36,
        stream.kind === "trade" ? 0.022 : 0.011,
        6,
      );
    }
  }

  function setPlan(plan: Plan) {
    clearStreams();
    for (const { mesh, mirror, shadow } of balls) {
      world.remove(mesh, mirror, shadow);
      mesh.material.dispose();
      shadow.material.dispose();
    }
    const throughput = new Map<string, number>();
    const totals = new Map<string, Flow>();
    for (const { from, to, value } of plan.payments) {
      const amount = Number(value);
      throughput.set(from, (throughput.get(from) ?? 0) + amount);
      throughput.set(to, (throughput.get(to) ?? 0) + amount);
      const flow = totals.get(from + to) ?? { from, to, value: 0 };
      flow.value += amount;
      totals.set(from + to, flow);
    }
    const busiest = Math.max(1, ...throughput.values());
    balls = plan.positions.map(({ currency, net }, i) => {
      const material = new THREE.MeshPhysicalMaterial({
        color: i ? BOTTOM : TOP,
        roughness: 0.06,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.5,
      });
      const mesh = new THREE.Mesh(sphere, material);
      const mirror = new THREE.Mesh(sphere, material);
      const shadow = new THREE.Mesh(
        plane,
        new THREE.MeshBasicMaterial({
          map: soft,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.renderOrder = 2;
      world.add(mesh, mirror, shadow);
      return {
        code: currency,
        mesh,
        mirror,
        shadow,
        radius:
          0.4 + 0.34 * Math.sqrt((throughput.get(currency) ?? 0) / busiest),
        open: net !== 0n,
        angle: (i / plan.positions.length) * Math.PI * 2 - Math.PI / 2,
      };
    });
    const payments = [...totals.values()];
    const trades = plan.trades.map(({ sell, buy, value }) => ({
      from: sell,
      to: buy,
      value: Number(value),
    }));
    const largest = Math.max(1, ...payments.map(({ value }) => value));
    addStreams(payments, "payment", largest);
    addStreams(trades, "trade", largest);
    drawnTurn = NaN;
    wake();
  }

  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();

  function draw(now: number) {
    frame = 0;
    const delta = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!still) clock += delta;
    if (!still && !held) drift += delta * 0.05;
    const settle = still ? 1 : 1 - Math.exp(-delta * 3.2);
    netted += (nettedGoal - netted) * settle;
    turn += (turnGoal + drift - turn) * (still ? 1 : 1 - Math.exp(-delta * 7));

    const logoX = wide ? 3.1 : 0;
    balls.forEach((ball, i) => {
      const t = ease(clamp(stage * 1.5 - (i % 6) * 0.08));
      const breathe = still ? 0 : Math.sin(clock * 1.1 + i) * 0.012;
      start.set(logoX, i === 0 ? LOGO_RADIUS * 3 : LOGO_RADIUS, 0);
      seat(ball, end);
      const { mesh, mirror, shadow } = ball;
      mesh.position.lerpVectors(start, end, t);
      if (i === 0)
        mesh.position.y = THREE.MathUtils.lerp(start.y, end.y, t ** 1.7);
      const radius =
        THREE.MathUtils.lerp(i < 2 ? LOGO_RADIUS : 0.02, ball.radius, t) *
        (1 + breathe * t);
      mesh.scale.setScalar(radius);
      mirror.position.copy(mesh.position).multiply(FLAT);
      mirror.scale.set(radius, -radius, radius);
      const height = Math.max(0, mesh.position.y - radius);
      shadow.position.set(
        mesh.position.x + 0.1,
        0.004 + i * 0.0005,
        mesh.position.z + 0.1,
      );
      shadow.scale.setScalar(radius * (3.1 + height));
      shadow.material.opacity = Math.max(0, 1 - height * 0.6);
      colour.copy(i ? BOTTOM : TOP);
      if (!ball.open) colour.lerp(SETTLED, netted * t);
      mesh.material.color.copy(colour);
    });

    const shown = ease(clamp(stage * 3 - 2));
    shapeStreams();
    for (const [index, stream] of streams.entries()) {
      const weight =
        shown *
        (stream.kind === "trade"
          ? ease(clamp(netted * 2 - 1))
          : 1 - ease(clamp(netted * 1.6 - (index % 5) * 0.12)));
      stream.coins.visible = stream.line.visible = weight > 0.01;
      if (!stream.coins.visible) continue;
      (stream.line.material as THREE.MeshBasicMaterial).opacity =
        weight * (stream.kind === "trade" ? 0.9 : 0.38);
      const size = (stream.kind === "trade" ? 0.085 : 0.058) * weight;
      for (let i = 0; i < stream.count; i += 1) {
        const along = (i / stream.count + clock * 0.13) % 1;
        stream.curve.getPoint(along, point);
        const taper = Math.min(1, along * 8, (1 - along) * 8);
        matrix.makeScale(size * taper, size * taper, size * taper);
        matrix.setPosition(point);
        stream.coins.setMatrixAt(i, matrix);
      }
      stream.coins.instanceMatrix.needsUpdate = true;
    }

    const view = ease(clamp(stage));
    const back = wide ? 1 : 1.95;
    camera.position.set(
      pointerX * 0.5,
      THREE.MathUtils.lerp(2.5, 7.6 * back, view) + pointerY * 0.25,
      THREE.MathUtils.lerp(wide ? 14.5 : 25, 12.6 * back, view),
    );
    camera.lookAt(
      0,
      THREE.MathUtils.lerp(wide ? 2.45 : 0.1, wide ? 0.2 : -4.2, view),
      0,
    );
    renderer.render(scene, camera);
    onFrame((code) => {
      const ball = balls.find((each) => each.code === code);
      if (!ball) return { x: -999, y: -999 };
      point.copy(ball.mesh.position).project(camera);
      return {
        x: ((point.x + 1) / 2) * canvas.clientWidth,
        y: ((1 - point.y) / 2) * canvas.clientHeight,
      };
    });
    if (!still) wake();
  }

  function wake() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    wide =
      clientWidth > 900 &&
      !matchMedia("(max-width: 1199px) and (orientation: portrait)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, wide ? 2 : 1.6));
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    drawnTurn = NaN;
    wake();
  });
  resize.observe(canvas);
  const watch = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    wake();
  });
  watch.observe(canvas);
  document.addEventListener("visibilitychange", wake);

  return {
    setPlan,
    setStage(value: number) {
      stage = value;
      wake();
    },
    setNetted(value: boolean) {
      nettedGoal = value ? 1 : 0;
      wake();
    },
    point(x: number, y: number) {
      pointerX = x;
      pointerY = y;
    },
    hold(value: boolean) {
      held = value;
    },
    spin(by: number) {
      turnGoal += by;
      wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      visible = false;
      resize.disconnect();
      watch.disconnect();
      document.removeEventListener("visibilitychange", wake);
      clearStreams();
      for (const { mesh, shadow } of balls) {
        mesh.material.dispose();
        shadow.material.dispose();
      }
      for (const each of [
        sphere,
        coin,
        plane,
        soft,
        paymentCoin,
        tradeCoin,
        floor.geometry,
        floor.material,
      ])
        each.dispose();
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
