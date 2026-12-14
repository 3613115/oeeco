import type {
  Collider,
  ColliderDesc,
  RigidBody,
} from "@dimforge/rapier2d-compat";
import {
  atGate,
  bladeAngle,
  deckCenter,
  onDeck,
  passage,
  boundary,
  clamp,
  distance,
  limit,
  rails,
  R,
  stable,
  surface,
  type Course,
  type Point,
  type Post,
} from "./geometry";
export * from "./geometry";

let api: typeof import("@dimforge/rapier2d-compat");
let loading: Promise<string> | undefined;
// Only the game client (or a test) invokes this. No WASM work during SSR.
export function initPhysics() {
  return (loading ??= import("@dimforge/rapier2d-compat")
    .then(async (module) => {
      await module.init();
      api = module;
      return api.version();
    })
    .catch((err) => {
      loading = undefined;
      throw err;
    }));
}

export type Sound =
  | "rail"
  | "stone"
  | "gear"
  | "cap"
  | "splash"
  | "warp"
  | "switch"
  | "cup"
  | "putt"
  | "sand"
  | "dust"
  | "bridge";

export const DT = 1 / 120,
  PULL = 92,
  MIN_PULL = 5,
  MAX = 475,
  MASS = 0.0459;
type Orientation = [number, number, number, number];
export type Round = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  orientation: Orientation;
  spin: number;
  power: number;
  impact: number;
  time: number;
  elapsed: number;
  strokes: number;
  penalties: number;
  travel: number;
  open: boolean;
  ride?: { index: number; offset: Point };
  sides: number;
  ported: boolean;
  banked: boolean;
  origin: Point;
  rest: Point;
  surface: ReturnType<typeof surface>["kind"];
  cool: number;
  mode: "ready" | "rolling" | "sunk" | "failed";
  effect?: Sound;
  event: number;
};
export function fresh(h: Course): Round {
  return {
    x: h.tee[0],
    y: h.tee[1],
    vx: 0,
    vy: 0,
    orientation: [0, 0, 0, 1],
    spin: 0,
    power: 0,
    impact: 0,
    time: 0,
    elapsed: 0,
    travel: 0,
    strokes: 0,
    penalties: 0,
    open: false,
    sides: 0,
    ported: false,
    banked: false,
    origin: h.tee,
    rest: h.tee,
    surface: "grass",
    cool: 0,
    mode: "ready",
    event: 0,
  };
}
function emit(s: Round, fx: Sound) {
  s.effect = fx;
  s.event++;
}

// dx and dy run from the center of the ball to the pulled-back pointer.
export function powerOf(dx: number, dy: number) {
  const d = Math.hypot(dx, dy);
  return Number.isFinite(d) && d >= MIN_PULL ? Math.min(1, d / PULL) : 0;
}
export function launchSpeed(power: number) {
  return MAX * power * (0.94 + 0.06 * power);
}
export function hit(s: Round, dx: number, dy: number) {
  const power = powerOf(dx, dy);
  if (s.mode !== "ready" || !power) return false;
  const k = -launchSpeed(power) / Math.hypot(dx, dy);
  s.vx = dx * k;
  s.vy = dy * k;
  s.power = power;
  s.origin = s.rest = [s.x, s.y];
  s.elapsed = s.cool = s.spin = 0;
  s.sides = 0;
  s.strokes++;
  s.mode = "rolling";
  emit(s, "putt");
  return true;
}

// Constant rolling resistance plus a small speed-dependent loss. The contact
// solver handles friction along walls. These terms act in the putting plane.
export const resistance: Record<Round["surface"], number> = {
  grass: 168,
  rough: 285,
  sand: 615,
  dust: 49,
  slope: 168,
  wind: 168,
  bridge: 139,
  deck: 192,
  water: 0,
};
const material = {
  rail: [0.68, 0.085],
  stone: [0.57, 0.15],
  gear: [0.76, 0.36],
  cap: [0.91, 0.12],
} as const;
type Material = keyof typeof material;
type Motion =
  | { body: RigidBody; rate: number }
  | { body: RigidBody; arm: Post }
  | { body: RigidBody; gate: Course["gates"][number] };
type Contact = { kind: Material; cap?: Post };

// The two components of the rolling axis lie in the green. The third is the
// disk spin produced by Rapier contact friction. Never rotate through a warp.
function roll(s: Round, dx: number, dy: number) {
  const length = Math.hypot(dx, dy);
  s.travel += length;
  const spin = s.spin * DT;
  const angle = Math.hypot(length / R, spin);
  if (!angle) return;
  const k = Math.sin(angle / 2) / angle,
    a = (-dy / R) * k,
    b = (dx / R) * k,
    c = spin * k,
    d = Math.cos(angle / 2);
  const [x, y, z, w] = s.orientation;
  s.orientation = [
    d * x + a * w + b * z - c * y,
    d * y + b * w + c * x - a * z,
    d * z + c * w + a * y - b * x,
    d * w - a * x - b * y - c * z,
  ];
}

// Every putt begins with a clean contact cache. A prediction gets its own
// instance, initialized at the same frozen mechanism phase as the live shot.
class Putt {
  world = new api.World({ x: 0, y: 0 });
  events = new api.EventQueue(true);
  ball: RigidBody;
  motions: Motion[] = [];
  contacts = new Map<number, Contact>();
  barrier?: Collider;
  shutter?: Collider;
  berth?: Round["ride"];
  departure?: Round["ride"];
  lastSpring = -1;
  constructor(h: Course, s: Round) {
    this.berth = this.departure = s.ride;
    s.ride = undefined;
    const w = this.world,
      B = api.RigidBodyDesc,
      C = api.ColliderDesc;
    w.timestep = DT;
    w.lengthUnit = 16;
    // Cover a whole step at top speed (including a moving blade).
    w.integrationParameters.normalizedPredictionDistance = 0.38;
    w.maxCcdSubsteps = 4;
    w.integrationParameters.normalizedAllowedLinearError = 0.0001;
    const attach = (
      shape: ColliderDesc,
      kind: Material,
      body?: RigidBody,
      cap?: Post,
    ) => {
      const [bounce, grip] = material[kind];
      const collider = w.createCollider(
        shape
          .setRestitution(bounce)
          .setFriction(grip)
          .setRestitutionCombineRule(api.CoefficientCombineRule.Max)
          .setFrictionCombineRule(api.CoefficientCombineRule.Min),
        body,
      );
      this.contacts.set(collider.handle, { kind, cap });
      return collider;
    };
    const { vertices, indices } = rails(h);
    attach(C.polyline(vertices, indices).setContactSkin(0.18), "rail");
    const bar = (l: number) => C.capsule(l, 6).setRotation(Math.PI / 2);
    for (const p of h.posts) {
      const { x, y, r, kind } = p;
      if (kind === "stone" || kind === "cap") {
        attach(C.ball(r).setTranslation(x, y), kind, undefined, p);
        continue;
      }
      if (p.style === "pendulum") {
        const body = w.createRigidBody(
          B.kinematicPositionBased()
            .setTranslation(x, y)
            .setRotation(bladeAngle(p, s.time)),
        );
        this.motions.push({ body, arm: p });
        attach(bar(r / 2).setTranslation(r / 2, 0), "gear", body);
        attach(C.ball(13).setTranslation(r, 0), "gear", body);
        continue;
      }
      const rate = p.rate || 1;
      const body = w.createRigidBody(
        B.kinematicPositionBased()
          .setTranslation(x, y)
          .setRotation(rate * s.time),
      );
      this.motions.push({ body, rate });
      if (kind === "mill") attach(bar(r), "gear", body);
      else {
        // Match the renderer's ten teeth, including the four-unit valleys.
        const v = new Float32Array(80),
          e = new Uint32Array(80);
        for (let i = 0; i < 40; i++) {
          const a = (i * Math.PI) / 20,
            k = i % 4 < 2 ? r + 2 : r - 2;
          v[2 * i] = k * Math.cos(a);
          v[2 * i + 1] = k * Math.sin(a);
          e[2 * i] = i;
          e[2 * i + 1] = (i + 1) % 40;
        }
        attach(C.polyline(v, e), "gear", body);
      }
    }
    for (const gate of h.gates) {
      const body = w.createRigidBody(
        B.kinematicPositionBased().setTranslation(atGate(gate, s.time), gate.y),
      );
      this.motions.push({ body, gate });
      attach(bar(gate.span * 0.62), "gear", body);
    }
    if (h.shutter) {
      const { half, x, y } = h.shutter;
      this.shutter = attach(bar(half).setTranslation(x, y), "gear");
      this.shutter.setEnabled(!passage(h, s.time, s.open));
    }
    if (h.eclipse && !s.open) {
      const { a, b } = h.eclipse,
        dx = b[0] - a[0],
        dy = b[1] - a[1];
      this.barrier = attach(
        C.capsule(Math.hypot(dx, dy) / 2, 6)
          .setRotation(Math.atan2(dy, dx) + Math.PI / 2)
          .setTranslation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
        "gear",
      );
    }
    const ball = (this.ball = w.createRigidBody(
      B.dynamic()
        .setTranslation(s.x, s.y)
        .setCcdEnabled(true)
        .setAngularDamping(3.2)
        .setCanSleep(true),
    ));
    w.createCollider(
      C.ball(R)
        .setMass(MASS)
        .setFriction(0.45)
        .setRestitution(0)
        .setActiveEvents(api.ActiveEvents.CONTACT_FORCE_EVENTS),
      ball,
    );
    ball.applyImpulse({ x: MASS * s.vx, y: MASS * s.vy }, true);
  }
  advance(h: Course, s: Round) {
    s.time += DT;
    s.elapsed += DT;
    s.cool -= DT;
    const floor = surface(h, s.x, s.y, s.time);
    if (
      floor.kind !== s.surface &&
      (floor.kind === "sand" ||
        floor.kind === "dust" ||
        floor.kind === "bridge")
    )
      emit(s, floor.kind);
    s.surface = floor.kind;
    const ball = this.ball,
      vel = ball.linvel();
    const slope = floor.kind === "slope" ? 1.36 : 1;
    const vx = vel.x + floor.ax * DT * slope,
      vy = vel.y + floor.ay * DT * slope;
    const speed = Math.hypot(vx, vy);
    const ratio =
      clamp(
        speed - (resistance[s.surface] + 0.055 * speed) * DT,
        0,
        MAX * 1.22,
      ) / (speed || 1);
    ball.setLinvel({ x: vx * ratio, y: vy * ratio }, false);
    for (const m of this.motions) {
      if ("gate" in m)
        m.body.setNextKinematicTranslation({
          x: atGate(m.gate, s.time),
          y: m.gate.y,
        });
      else if ("arm" in m)
        m.body.setNextKinematicRotation(bladeAngle(m.arm, s.time));
      else m.body.setNextKinematicRotation(m.rate * s.time);
    }
    if (this.shutter && h.shutter) {
      // Let a ball already inside the opening clear before the bar closes.
      const open = passage(h, s.time, s.open);
      if (open || Math.abs(s.y - h.shutter.y) > R + 6)
        this.shutter.setEnabled(!open);
    }
    this.world.step(this.events);
    const p = ball.translation();
    s.spin = ball.angvel();
    roll(s, p.x - s.x, p.y - s.y);
    s.x = p.x;
    s.y = p.y;
    this.events.drainContactForceEvents((event) => {
      const mat =
        this.contacts.get(event.collider1()) ??
        this.contacts.get(event.collider2());
      if (!mat) return;
      const strength = (event.totalForceMagnitude() * DT) / MASS;
      if (mat.kind === "rail" && strength > 2) {
        s.banked = true;
        const b = h.banks;
        if (
          b &&
          !s.open &&
          s.y >= b.top &&
          s.y <= b.bottom &&
          Math.abs(Math.abs(s.x - b.x) - (b.half - R)) < 3
        ) {
          s.sides |= s.x < b.x ? 1 : 2;
          if (b.required === 1 || s.sides === 3) {
            s.open = true;
            emit(s, "switch");
            return;
          }
        }
      }
      if (
        mat.kind === "cap" &&
        mat.cap &&
        s.elapsed - this.lastSpring > 0.12 &&
        strength > 1
      ) {
        this.lastSpring = s.elapsed;
        const x = p.x - mat.cap.x,
          y = p.y - mat.cap.y,
          length = Math.hypot(x, y) || 1;
        const v = ball.linvel(),
          outward = (v.x * x + v.y * y) / length;
        const kick = mat.cap.impulse ?? 272;
        const boost = (MASS * clamp(kick - outward, 0, kick)) / length;
        const [bx, by] = mat.cap.bias ?? [0, 0];
        ball.applyImpulse(
          {
            x: boost * x + MASS * bx * kick * 0.38,
            y: boost * y + MASS * by * kick * 0.38,
          },
          true,
        );
      } else if (strength < 24) return;
      s.impact = Math.min(1, strength / (MAX * 1.55));
      emit(s, mat.kind);
    });
    const v = ball.linvel();
    s.vx = v.x;
    s.vy = v.y;
    const speedOut = Math.hypot(v.x, v.y);
    if (
      !Number.isFinite(s.x + s.y + speedOut) ||
      s.elapsed > 9 ||
      // If a closing master gate squeezes a ball into the rail, return
      // immediately to the last playable lie outside the sweep.
      boundary(h, s.x, s.y).depth < R - (h.expert ? 0.001 : 1.5)
    ) {
      this.stop(h, s, s.rest, this.berth);
      return;
    }
    if (h.eclipse && !s.open && distance(s.x, s.y, h.eclipse.rune) < 21) {
      s.open = true;
      this.barrier?.setEnabled(false);
      emit(s, "switch");
    }
    if (h.portals && s.cool <= 0) {
      const index = h.portals.findIndex((p) => distance(s.x, s.y, p) < 17);
      if (index >= 0) {
        [s.x, s.y] = h.portals[1 - index];
        ball.setTranslation({ x: s.x, y: s.y }, true);
        s.cool = 0.32;
        s.ported = true;
        // Clear the exit ring even when a tap barely reaches the entrance.
        if (speedOut < 118) {
          const theta = speedOut ? Math.atan2(v.y, v.x) : -Math.PI / 2;
          s.vx = 118 * Math.cos(theta);
          s.vy = 118 * Math.sin(theta);
          ball.setLinvel({ x: s.vx, y: s.vy }, true);
        }
        emit(s, "warp");
      }
    }
    const dest = surface(h, s.x, s.y, s.time).kind;
    const stopped = Math.hypot(s.vx, s.vy) < 1.2 || ball.isSleeping();
    if (dest === "water" || (stopped && dest === "bridge")) {
      s.penalties++;
      s.strokes++;
      emit(s, "splash");
      this.stop(h, s, s.origin, this.departure);
      return;
    }
    if (
      (!h.banks || s.open) &&
      distance(s.x, s.y, h.cup) < 12.5 &&
      speedOut < 221
    ) {
      this.stop(h, s, h.cup);
      s.mode = "sunk";
      emit(s, "cup");
      return;
    }
    if (dest === "deck" && h.decks) {
      const index = onDeck(h, s.x, s.y, s.time);
      const [x, y] = deckCenter(h.decks[index], s.time);
      this.berth = { index, offset: [s.x - x, s.y - y] };
      s.rest = [s.x, s.y];
    } else if (stable(h, s.x, s.y, s.open)) {
      this.berth = undefined;
      s.rest = [s.x, s.y];
    }
    if (stopped) this.stop(h, s, s.rest, this.berth);
  }
  stop(h: Course, s: Round, where: Point, ride?: Round["ride"]) {
    this.ball.sleep();
    [s.x, s.y] = where;
    s.ride = ride;
    followDeck(h, s);
    s.vx = s.vy = s.spin = 0;
    s.mode = s.strokes >= limit(h) ? "failed" : "ready";
    s.surface = surface(h, s.x, s.y, s.time).kind;
  }
  free() {
    this.events.free();
    this.world.free();
  }
}
const putts = new WeakMap<Round, Putt>();
export function dispose(s: Round) {
  putts.get(s)?.free();
  putts.delete(s);
}
function followDeck(h: Course, s: Round) {
  if (!s.ride || !h.decks) return;
  const { index, offset } = s.ride,
    [x, y] = deckCenter(h.decks[index], s.time);
  s.x = x + offset[0];
  s.y = y + offset[1];
}
export function step(h: Course, s: Round) {
  if (s.mode === "ready") {
    s.time += DT;
    followDeck(h, s);
    return;
  }
  if (s.mode !== "rolling") return;
  let sim = putts.get(s);
  if (!sim) {
    sim = new Putt(h, s);
    putts.set(s, sim);
  }
  sim.advance(h, s);
  if (s.mode !== "rolling") dispose(s);
}
export function predict(h: Course, round: Round, dx: number, dy: number) {
  if (h.expert) throw new Error("Expert holes have no trajectory guide");
  const s = { ...round },
    points: Point[] = [];
  if (hit(s, dx, dy)) {
    let last = s.travel;
    while (s.mode === "rolling") {
      step(h, s);
      if (s.mode === "rolling" && s.travel - last >= 11) {
        points.push([s.x, s.y]);
        last = s.travel;
      }
    }
  }
  return { points, end: s };
}
