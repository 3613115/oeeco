// This module runs in both the Solo host and the room process. No platform or renderer dependencies.
export const RULES = {
  width: 6400,
  height: 4400,
  hz: 30,
  sync: 20,
  seconds: 300,
  grace: 15,
  max: 24,
  target: 16,
  bots: 12,
  initial: 100,
  pace: 256.7,
  boost: 1.7,
  boostSeconds: 3,
  rechargeSeconds: 10,
  substeps: 3,
  drops: 0.7,
  starterDrop: 12,
  maxDropMass: 3200,
  maxLooseMass: 9600,
  maxLooseOrbs: 1400,
  dropSeconds: 30,
  food: 2250,
  respawn: 60,
  qualify: 4,
  countdown: 10,
  wait: 30,
};
export const { width: W, height: H, hz: HZ } = RULES;
// Integer units keep both the 90-tick burn and 300-tick refill exact.
export const fullEnergy = HZ * RULES.boostSeconds * RULES.rechargeSeconds;
export const energyPercent = (s: Snake) => (100 * s.energy) / fullEnergy;
export const areas = [
  "Meadow Fields",
  "Crystal Basin",
  "Wildwood",
  "Ancient Ruins",
  "Central Arena",
];
export const names = [
  "Verdant",
  "Frostline",
  "Ember",
  "Orchid",
  "Solar",
  "Void",
  "Crystal Bloom",
  "Ancient Guardian",
];
export const colors = [
  "#61f7a6",
  "#80e4ff",
  "#ff7960",
  "#ee98fc",
  "#ffda5e",
  "#a699ff",
  "#50fff1",
  "#dfbf8c",
];
export const reactions = [
  "Good luck!",
  "Nice move!",
  "Well played!",
  "Again?",
  "🌿",
  "🌙",
  "✨",
  "💚",
];
export const botsFor = (h: number) =>
  Math.min(RULES.bots, Math.max(0, RULES.target - h));
export const points = (place: number) =>
  [0, 100, 75, 60, 50][place] ??
  (place <= 8 ? 35 : place <= 12 ? 25 : place <= 16 ? 15 : 5);
export type Mode = "endless" | "timed";
export type Point = { x: number; y: number };
export type Role = "Explorer" | "Survivor" | "Hunter" | "Opportunist";
export type Food = Point & {
  id: number;
  kind: number;
  value: number;
  expiry: number;
};
// The fourth rendering field is a shimmer seed for ordinary food, or the
// actual mass of a dropped orb. Both hosts use this same wire format.
export function packPickup(out: number[], f: Food) {
  out.push(f.x, f.y, f.kind, f.kind === 3 ? f.value : f.id);
}
export type Burst = Point & { id: string; mass: number; skin: number };
export function burstOf({ id, x, y, mass, skin }: Snake): Burst {
  return { id, x, y, mass, skin };
}
export const sq = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
export const delta = (a: number, b: number) =>
  Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const bound = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(n, max));
export const region = ({ x, y }: Point) =>
  Math.hypot(x - W / 2, y - H / 2) < 880
    ? 4
    : (x < W / 2 ? 0 : 1) + (y < H / 2 ? 0 : 2);
export const radius = (m: number) =>
  12 * Math.min(2.5, (m / RULES.initial) ** 0.25);
export const lengthOf = (m: number) => 168 * (m / RULES.initial) ** 0.75;
export const speed = (m: number) =>
  RULES.pace * bound(1.02 - Math.log2(m / 100) * 0.032, 0.78, 1.06);
// A starting snake reverses in three ticks. Even a giant needs at most five.
export const turn = (m: number) =>
  Math.PI * 10 * bound((m / RULES.initial) ** -0.12, 0.7, 1);
export const tailFactor = (i: number, n: number) =>
  1 - 0.32 * Math.max(0, (i / Math.max(1, n - 1) - 0.9) * 10) ** 2;
export type Result = {
  idle?: boolean;
  peak: number;
  seconds: number;
  eaten: number;
  gold: number;
  crystals: number;
  kills: number;
  regions: number;
  boosts: number;
  cause: string;
  rank: number;
  points: number;
  ranked: boolean;
  timed: boolean;
  private: boolean;
};
export type Body = Point & {
  id: string;
  name: string;
  skin: number;
  a: number;
  mass: number;
  path: Point[];
  boost: boolean;
  flash: number;
};
export interface Snake extends Body {
  target: number;
  push: boolean;
  energy: number;
  exhausted: boolean;
  ai?: Role;
  defend: boolean;
  born: number;
  death: number;
  cause: string;
  peak: number;
  eaten: number;
  gold: number;
  crystals: number;
  kills: number;
  regions: number;
  boosts: number;
  roam: number;
  ranked: boolean;
  validKills: number;
}
export function result(
  s: Snake,
  tick: number,
  timed: boolean,
  privateRoom: boolean,
  rank: number,
  score = 0,
): Result {
  const { peak, eaten, gold, crystals, kills, regions, boosts, cause, ranked } =
    s;
  return {
    peak: Math.floor(peak),
    seconds: Math.floor(((s.death || tick) - s.born) / HZ),
    eaten,
    gold,
    crystals,
    kills,
    regions,
    boosts,
    cause,
    rank,
    points: score,
    ranked,
    timed,
    private: privateRoom,
  };
}
export function order(a: Snake, b: Snake) {
  return (
    Number(!!a.death) - Number(!!b.death) ||
    b.death - a.death ||
    b.mass - a.mass ||
    b.kills - a.kills ||
    a.id.localeCompare(b.id)
  );
}
const cell = 128;
const cellId = (x: number, y: number) =>
  Math.floor(x / cell) + Math.floor(y / cell) * 128;
class Grid<T extends Point> {
  cells = new Map<number, T[]>();
  add(t: T) {
    const key = cellId(t.x, t.y),
      items = this.cells.get(key);
    if (items) items.push(t);
    else this.cells.set(key, [t]);
  }
  remove(t: T) {
    const items = this.cells.get(cellId(t.x, t.y));
    if (items) items.splice(items.indexOf(t), 1);
  }
  near(p: Point, r: number, fn: (item: T) => void) {
    for (
      let y = Math.floor((p.y - r) / cell);
      y <= Math.floor((p.y + r) / cell);
      y++
    )
      for (
        let x = Math.floor((p.x - r) / cell);
        x <= Math.floor((p.x + r) / cell);
        x++
      ) {
        const list = this.cells.get(x + y * 128);
        if (list) for (const item of list) fn(item);
      }
  }
}
type Segment = Point & { s: Snake; i: number; r: number };
const roles: Role[] = [
  "Explorer",
  "Survivor",
  "Opportunist",
  "Hunter",
  "Survivor",
  "Explorer",
  "Explorer",
  "Survivor",
  "Hunter",
  "Opportunist",
  "Survivor",
  "Explorer",
];
const botNames = [
  "Clover",
  "Lagoon",
  "Pip",
  "Kite",
  "Moss",
  "Tansy",
  "Fenn",
  "Dew",
  "Vesper",
  "Echo",
  "Sage",
  "Luna",
];
function edge(p: Point) {
  return Math.min(p.x, p.y, W - p.x, H - p.y);
}
// Identical fixed steps for world simulation and unacknowledged local input.
export type Motion = Body &
  Pick<
    Snake,
    "boosts" | "defend" | "regions" | "push" | "energy" | "exhausted" | "target"
  >;
export function updateBoost(s: Motion) {
  if (!s.push) s.exhausted = false;
  const active =
    s.push && !s.defend && !s.exhausted && s.energy >= RULES.rechargeSeconds;
  if (active) {
    if (!s.boost) s.boosts++;
    s.energy -= RULES.rechargeSeconds;
    if (s.energy < RULES.rechargeSeconds) s.exhausted = true;
  } else {
    s.energy = Math.min(fullEnergy, s.energy + RULES.boostSeconds);
    if (s.push && !s.defend) s.exhausted = true;
  }
  s.boost = active;
}
export function advanceHead(s: Motion, fraction = 1) {
  const dt = fraction / (HZ * RULES.substeps);
  const max = turn(s.mass) * dt;
  const change = bound(delta(s.target, s.a), -max, max);
  const heading = s.a + change * 0.5;
  s.a = delta(s.a + change, 0);
  const d = speed(s.mass) * (s.boost ? RULES.boost : 1) * dt;
  s.x += Math.cos(heading) * d;
  s.y += Math.sin(heading) * d;
}
export function movePart(s: Motion) {
  advanceHead(s);
  s.regions |= 1 << region(s);
  s.path.unshift({ x: s.x, y: s.y });
  let distance = 0;
  const len = lengthOf(s.mass);
  for (let i = 1; i < s.path.length; i++) {
    distance += Math.sqrt(sq(s.path[i - 1], s.path[i]));
    if (distance >= len) {
      s.path.length = i + 1;
      break;
    }
  }
}

export class World {
  tick = 0;
  snakes = new Map<string, Snake>();
  food = new Map<number, Food>();
  pellets = new Grid<Food>();
  segments = new Grid<Segment>();
  // Rebuild the collision grid three times per tick without allocating a
  // new object per body sample. A retired snake never pins its scratch space.
  private segmentPool = new WeakMap<Snake, Segment[]>();
  serial = 0;
  counts = [0, 0, 0, 0];
  looseMass = 0;
  // A finite pool funds small starter deaths. Only mass lost from real
  // growth or expired drops refills it, never a respawn.
  private starterReserve = RULES.max * RULES.starterDrop;
  deaths: Snake[] = [];
  constructor(
    private seed = 0x13371337,
    fill = true,
  ) {
    if (fill) this.populate(RULES.food);
  }
  rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  clear(p: Point, r: number) {
    if (edge(p) < r) return false;
    let ok = true;
    this.segments.near(p, r + 30, (t) => {
      if (sq(t, p) < (r + t.r) ** 2) ok = false;
    });
    return ok;
  }
  addFood(p: Point, kind: number, value: number, life = 0) {
    if (!this.clear(p, kind === 3 ? 14 : 8)) return false;
    const f: Food = {
      x: Math.round(p.x),
      y: Math.round(p.y),
      kind,
      value,
      id: ++this.serial,
      expiry: life ? this.tick + life : 0,
    };
    this.food.set(f.id, f);
    this.pellets.add(f);
    this.counts[kind]++;
    if (kind === 3) this.looseMass += value;
    return true;
  }
  removeFood(f: Food) {
    this.food.delete(f.id);
    this.counts[f.kind]--;
    if (f.kind === 3) this.looseMass -= f.value;
    this.pellets.remove(f);
  }
  populate(n: number) {
    for (let i = 0; i < n * 6 && n > 0; i++) {
      const p = {
        x: 32 + this.rand() * (W - 64),
        y: 32 + this.rand() * (H - 64),
      };
      const zone = region(p);
      if (
        this.rand() >
        [
          1,
          0.74,
          0.48 + 0.27 * Math.sin(p.x * 0.012) * Math.cos(p.y * 0.012),
          0.37,
          0.91,
        ][zone]
      )
        continue;
      const rare = this.rand();
      let k = 0;
      if (rare < [0.006, 0.14, 0.015, 0.11, 0.01][zone] && this.counts[2] < 56)
        k = 2;
      else if (
        rare > [0.99, 0.99, 0.98, 0.9, 0.61][zone] &&
        this.counts[1] < 84
      )
        k = 1;
      if (
        this.addFood(
          p,
          k,
          [1, 6, 12][k] + Math.floor(this.rand() * [2, 5, 7][k]),
        )
      )
        n--;
    }
  }
  index(s: Snake) {
    const r = radius(s.mass);
    let pool = this.segmentPool.get(s);
    if (!pool) this.segmentPool.set(s, (pool = []));
    for (let i = 0; i < s.path.length; i++) {
      const p = s.path[i];
      const sample = (pool[i] ??= { x: 0, y: 0, s, i, r: 0 });
      sample.x = p.x;
      sample.y = p.y;
      sample.r = r * tailFactor(i, s.path.length);
      this.segments.add(sample);
    }
  }
  rebuild() {
    this.segments.cells.clear();
    for (const s of this.snakes.values()) if (!s.death) this.index(s);
  }
  spawn(id: string, name: string, skin: number, ai?: Role) {
    if ([...this.snakes.values()].filter((s) => !s.death).length >= RULES.max)
      return;
    let best: Point | undefined,
      heading = 0,
      bestScore = 0;
    for (let j = 0; j < 24; j++) {
      const p = {
        x: 400 + this.rand() * (W - 800),
        y: 400 + this.rand() * (H - 800),
      };
      let a = this.rand() * 2 * Math.PI;
      // Give a returning player room to react at twice the original speed.
      const runway = speed(RULES.initial) * 4;
      if (
        edge({ x: p.x + Math.cos(a) * runway, y: p.y + Math.sin(a) * runway }) <
        100
      )
        a = angle(p, { x: W / 2, y: H / 2 }) + (this.rand() - 0.5) * 0.8;
      let score = 620;
      if (!this.clear(p, 260)) continue;
      for (const s of this.snakes.values())
        if (!s.death) {
          // Compare both travel paths, including the faster Boost approach.
          const dx = p.x - s.x,
            dy = p.y - s.y;
          const vx =
            speed(RULES.initial) * Math.cos(a) -
            speed(s.mass) * (s.boost ? RULES.boost : 1) * Math.cos(s.a);
          const vy =
            speed(RULES.initial) * Math.sin(a) -
            speed(s.mass) * (s.boost ? RULES.boost : 1) * Math.sin(s.a);
          const time = bound(
            -(dx * vx + dy * vy) / (vx * vx + vy * vy || 1),
            0,
            1,
          );
          score = Math.min(score, Math.hypot(dx + time * vx, dy + time * vy));
        }
      score += this.rand() * 75;
      if (score > 360 && score > bestScore) {
        best = p;
        heading = a;
        bestScore = score;
      }
    }
    if (!best) return;
    const { x, y } = best,
      a = heading;
    const path = Array.from({ length: 35 }, (_, i) => ({
      x: x - i * 5 * Math.cos(a),
      y: y - i * 5 * Math.sin(a),
    }));
    const s: Snake = {
      id,
      name,
      skin,
      x,
      y,
      a,
      ai,
      path,
      target: a,
      boost: false,
      push: false,
      defend: false,
      energy: fullEnergy,
      exhausted: false,
      flash: 0,
      born: this.tick,
      death: 0,
      cause: "",
      mass: RULES.initial,
      peak: RULES.initial,
      eaten: 0,
      gold: 0,
      crystals: 0,
      kills: 0,
      boosts: 0,
      regions: 1 << region(best),
      roam: a,
      ranked: false,
      validKills: 0,
    };
    this.snakes.set(id, s);
    this.index(s);
    return s;
  }
  balance(humans: number) {
    const count = botsFor(humans);
    for (let i = 0; i < 12; i++) {
      const id = "bot" + i,
        s = this.snakes.get(id);
      if (i < count) {
        if (!s || (s.death && this.tick - s.death >= RULES.respawn))
          this.spawn(id, botNames[i], (i + 1) % 8, roles[i]);
      } else if (s) this.snakes.delete(id);
    }
  }
  private think(s: Snake) {
    const avoid = s.defend,
      hunter = s.ai === "Hunter",
      cautious = s.ai === "Survivor" || avoid;
    if ((this.tick + s.id.length * 3) % 90 === 0 || this.tick === 3)
      s.roam += this.rand() * 2.5 - 1.25;
    let desired = s.roam,
      score = -Infinity,
      attack = false;
    if (!avoid) {
      this.pellets.near(s, 460, (f) => {
        const d = Math.sqrt(sq(s, f));
        if (d > 460) return;
        const a = angle(s, f);
        const value =
          (s.ai === "Opportunist" && f.kind === 3 ? 520 : 0) +
          Math.min(f.value, 20) * 10 -
          d -
          Math.abs(delta(a, s.a)) * 110;
        if (value > score) {
          score = value;
          desired = a;
        }
      });
      if (hunter)
        for (const p of this.snakes.values()) {
          if (
            p === s ||
            p.death ||
            p.mass > s.mass * 1.25 ||
            sq(p, s) > 440 ** 2
          )
            continue;
          desired = angle(s, {
            x: p.x + Math.cos(p.a) * 130,
            y: p.y + Math.sin(p.a) * 130,
          });
          attack = true;
          break;
        }
    }
    const nearby: Segment[] = [];
    this.segments.near(s, 340, (t) => {
      if (t.s !== s) nearby.push(t);
    });
    let cost = Infinity,
      best = s.a;
    const horizon = speed(s.mass) * (s.boost ? 0.95 : 0.67);
    for (const offset of [
      delta(desired, s.a),
      0,
      0.42,
      -0.42,
      0.85,
      -0.85,
      1.4,
      -1.4,
      2.1,
      -2.1,
      Math.PI,
    ]) {
      const a = s.a + offset;
      let v = Math.abs(delta(desired, a)) * 30 + Math.abs(offset) * 5;
      for (let j = 1; j <= 4; j++) {
        const d = (horizon * j) / 4;
        const h = s.a + offset * Math.min(1, j * 0.49);
        const p = { x: s.x + Math.cos(h) * d, y: s.y + Math.sin(h) * d };
        v += (Math.max(0, 90 - edge(p)) * 4) / j;
        for (let k = 0; k < nearby.length; k += 3) {
          const t = nearby[k],
            dist = sq(p, t);
          const limit = (t.r + radius(s.mass) + (cautious ? 54 : 32)) ** 2;
          if (dist < limit) v += ((1 - dist / limit) * 175) / j;
        }
      }
      if (v < cost) {
        cost = v;
        best = a;
      }
    }
    s.target = best;
    s.push =
      attack &&
      cost < 22 &&
      !s.exhausted &&
      (s.boost || s.energy >= fullEnergy * 0.3);
  }
  eliminate(s: Snake, cause: string) {
    if (s.death) return;
    s.death = Math.max(1, this.tick);
    s.cause = cause;
    s.boost = false;
    this.deaths.push(s);
  }
  private drop(s: Snake) {
    const earned = Math.max(0, Math.floor(s.mass) - RULES.initial);
    const starter = Math.min(this.starterReserve, RULES.starterDrop);
    const budget = Math.min(
      Math.floor(earned * RULES.drops) + starter,
      Math.floor(s.mass * RULES.drops),
      RULES.maxDropMass,
      RULES.maxLooseMass - this.looseMass,
    );
    const count = Math.min(
      budget,
      Math.ceil(1.9 * Math.sqrt(budget)),
      RULES.maxLooseOrbs - this.counts[3],
    );
    let released = 0;
    const spread = Math.min(160, 23 + Math.sqrt(budget) * 3.4);
    for (let i = 0; i < count; i++) {
      // Concentrate part of a giant's bounty at impact, scatter the rest down its trail.
      const p =
        i % 4 === 0 ? s : s.path[Math.floor((s.path.length * i) / count)];
      const value = Math.floor(budget / count) + Number(i < budget % count);
      for (let tryNo = 0; tryNo < 10; tryNo++) {
        const d = 12 + Math.sqrt(this.rand()) * spread + tryNo * 11,
          a = this.rand() * Math.PI * 2;
        if (
          this.addFood(
            {
              x: bound(p.x + Math.cos(a) * d, 20, W - 20),
              y: bound(p.y + Math.sin(a) * d, 20, H - 20),
            },
            3,
            value,
            HZ * RULES.dropSeconds,
          )
        ) {
          released += value;
          break;
        }
      }
    }
    this.starterReserve = Math.min(
      RULES.max * RULES.starterDrop,
      this.starterReserve + earned - released,
    );
  }
  step() {
    this.tick++;
    this.deaths = [];
    const active = [...this.snakes.values()]
      .filter((s) => !s.death)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (this.tick % 3 === 0)
      for (const s of active) if (s.ai || s.defend) this.think(s);
    for (const s of active) updateBoost(s);
    // Subdivide travel, not energy, AI, or the authoritative clock. At top
    // speed each sample is <6 units apart, even during a full reversal.
    for (let i = 0; i < RULES.substeps; i++) {
      for (const s of active) if (!s.death) movePart(s);
      this.rebuild();
      this.contacts(active);
    }
    if (this.deaths.length) {
      this.rebuild();
      for (const s of this.deaths) this.drop(s);
    }
    this.collect(active);
    if (this.tick % 15 === 0) {
      for (const f of this.food.values()) {
        if (!f.expiry || f.expiry > this.tick) continue;
        if (f.kind === 3)
          this.starterReserve = Math.min(
            RULES.max * RULES.starterDrop,
            this.starterReserve + f.value,
          );
        this.removeFood(f);
      }
      this.populate(
        Math.min(
          42,
          RULES.food - this.counts[0] - this.counts[1] - this.counts[2],
        ),
      );
    }
  }
  private contacts(active: Snake[]) {
    // Resolve all contacts at each instant before removing any participant.
    const dead = new Map<Snake, [string, Snake?]>();
    for (const s of active) {
      if (s.death) continue;
      const r = radius(s.mass);
      if (edge(s) <= r) dead.set(s, ["Outer boundary"]);
      for (const t of active)
        if (t !== s && !t.death && sq(s, t) < (r + radius(t.mass)) ** 2) {
          dead.set(s, ["Head to head"]);
          dead.set(t, ["Head to head"]);
        }
      this.segments.near(s, r + 30, (t) => {
        if (t.s === s || !t.i || dead.has(s)) return;
        if (sq(t, s) < (t.r + r * 0.9) ** 2)
          dead.set(s, ["Hit " + t.s.name, t.s]);
      });
    }
    for (const [s, [reason, killer]] of dead) {
      this.eliminate(s, reason);
      if (killer && !killer.defend && !s.defend) {
        killer.kills++;
        if (!s.ai) killer.validKills++;
      }
    }
  }
  private collect(active: Snake[]) {
    const claims = new Map<Food, Snake>();
    for (const s of active)
      if (!s.death)
        this.pellets.near(s, 40, (f) => {
          const dist = sq(f, s);
          if (dist > (radius(s.mass) + 10) ** 2) return;
          const rival = claims.get(f);
          if (
            !rival ||
            dist < sq(f, rival) ||
            (dist === sq(f, rival) && s.id < rival.id)
          )
            claims.set(f, s);
        });
    for (const [f, s] of claims) {
      s.mass += f.value;
      s.eaten++;
      s.flash = this.tick;
      s.peak = Math.max(s.peak, s.mass);
      if (f.kind === 1) s.gold++;
      if (f.kind === 2) s.crystals++;
      this.removeFood(f);
    }
  }
}
