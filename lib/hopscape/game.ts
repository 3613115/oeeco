import { type Level, type Step, type Surface, type World } from "./levels";

export const HZ = 120;
export const CHARGE_MS = 780;
export const MIN_RANGE = 87;
export const MAX_RANGE = 384;
const GRAVITY = 840;
const TAKEOFF = 293;
const SPRING = 347;
const PHASE_PERIOD = 250;
const PERFECT_RADIUS = 0.34;
export const ENDLESS_UNLOCK = 4;

export type Point = { x: number; y: number };
export type Platform = Point & {
  id: number; z: number; radius: number; surface: Surface; bearing: number;
  move: number; drift: number; period: number; offset: number; open: number;
  light: { x: number; y: number; z: number; taken: boolean } | null;
};
export type Stats = { score: number; jumps: number; perfect: number; streak: number; combo: number; lights: number; accuracy: number };
export type Mode = "tutorial" | "journey" | "endless";
export type Stage = "ready" | "charging" | "flight" | "landing" | "falling" | "complete" | "failed";
export type Miss = "short" | "long" | "faded";
export type Event = { type: "launch" | "land" | "perfect" | "light" | "fall" | "complete" | "failed"; id?: number; miss?: Miss; points?: number };
export type Flight = { from: Point; z: number; vx: number; vy: number; lift: number; landing: number; time: number };
export type Run = {
  mode: Mode; level: number; name: string; world: World; seed: number; random: number;
  platforms: Platform[]; current: number; elapsed: number; arrived: number;
  started: number; stage: Stage; stats: Stats; offset: Point; player: Point & { z: number };
  flight: Flight | null; miss: Miss | null; settle: number; charge: number; finish: boolean;
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const direction = (degrees: number) => ({ x: Math.cos(degrees * Math.PI / 180), y: Math.sin(degrees * Math.PI / 180) });
const flightTime = (z: number, target: number, lift: number) => (lift + Math.sqrt(lift ** 2 + 2 * GRAVITY * (z - target))) / GRAVITY;
const liftFrom = (platform: Platform) => platform.surface === "bounce" ? SPRING : TAKEOFF;
const range = (amount: number) => MIN_RANGE + (MAX_RANGE - MIN_RANGE) * amount;
const fraction = (range: number) => clamp((range - MIN_RANGE) / (MAX_RANGE - MIN_RANGE), 0, 1);
export const chargeFraction = (ms: number) => clamp(ms / CHARGE_MS, 0, 1);
export const accuracyPercent = (stats: Stats) => stats.jumps ? Math.round(stats.accuracy / stats.jumps * 100) : 0;
export const medal = (stats: Stats) => stats.perfect === stats.jumps && stats.jumps > 0 ? 3 : stats.perfect >= Math.ceil(stats.jumps / 2) ? 2 : 1;

function start(world: World): Platform {
  return { id: 0, x: 0, y: 0, z: 8, radius: 60, surface: world === "garden" ? "stone" : world === "town" ? "wood" : "jade",
    bearing: 23, move: 0, drift: 0, period: 320, offset: 0, open: PHASE_PERIOD, light: null };
}

export function makePlatform(previous: Platform, step: Step): Platform {
  const [length, bearing, radius, z, surface, options] = step;
  const { x: dx, y: dy } = direction(bearing);
  const id = previous.id + 1;
  const x = previous.x + dx * length;
  const y = previous.y + dy * length;
  const t = flightTime(previous.z, z, liftFrom(previous)) * 0.53;
  return {
    id, x, y, z, radius, surface, bearing, move: options?.move ?? 0, drift: options?.drift ?? 0,
    period: 300 + id % 4 * 34, offset: id * 53, open: options?.open ?? PHASE_PERIOD,
    light: options?.light ? { x: previous.x + dx * length * 0.53, y: previous.y + dy * length * 0.53,
      z: previous.z + liftFrom(previous) * t - GRAVITY * t * t / 2, taken: false } : null,
  };
}

export function platformAt(platform: Platform, tick: number): Point {
  const axis = direction(platform.bearing);
  const cycle = Math.sin((tick + platform.offset) / platform.period * 2 * Math.PI);
  return { x: platform.x + (axis.x * platform.move - axis.y * platform.drift) * cycle,
    y: platform.y + (axis.y * platform.move + axis.x * platform.drift) * cycle };
}

// A fading platform stays solid after landing. The next one begins its cycle upon arrival.
export function phaseAt(platform: Platform, age: number) {
  const position = Math.max(0, age) % PHASE_PERIOD;
  return { solid: position < platform.open, remaining: platform.open === PHASE_PERIOD ? 1 :
    (position < platform.open ? platform.open - position : PHASE_PERIOD - position) / PHASE_PERIOD };
}

export function reachable(from: Platform, to: Platform): boolean {
  const separation = distance(from, to);
  const spread = from.radius + Math.hypot(from.move, from.drift) + Math.hypot(to.move, to.drift);
  return separation - spread > MIN_RANGE - to.radius * PERFECT_RADIUS &&
    separation + spread < MAX_RANGE + to.radius * PERFECT_RADIUS &&
    Math.abs(from.z - to.z) <= 42 && to.open >= 150;
}

function nextRandom(run: Run) {
  run.random = (Math.imul(run.random, 1664525) + 1013904223) >>> 0;
  return run.random / 4294967296;
}

function extend(run: Run) {
  while (run.platforms.at(-1)!.id < run.current + 5) {
    const previous = run.platforms.at(-1)!;
    const grade = Math.min(1, previous.id / 68);
    const index = previous.id + 1;
    let candidate: Platform | undefined;
    for (let attempt = 0; attempt < 12 && !candidate; attempt++) {
      const length = Math.round(164 + grade * 63 + nextRandom(run) * (43 + grade * 15));
      const bearing = (index % 2 === 0 ? 57 : 10) + Math.round(nextRandom(run) * 32);
      const radius = Math.round(62 - grade * 19 + nextRandom(run) * 8);
      const z = Math.round(clamp(previous.z + (nextRandom(run) - 0.5) * (15 + grade * 37), 0, 45));
      const moving = index >= 7 && index % 4 !== 0 && nextRandom(run) < 0.12 + grade * 0.32;
      const platform = makePlatform(previous, [length, bearing, radius, z, index % 6 === 0 ? "lantern" : index % 3 === 0 ? "lotus" : "stone",
        { move: moving ? 13 + grade * 18 : 0, drift: moving ? 8 : 0, light: nextRandom(run) < 0.63 ? true : undefined }]);
      if (reachable(previous, platform)) candidate = platform;
    }
    // This distance leaves margin from both charge caps for the largest supported source.
    run.platforms.push(candidate ?? makePlatform(previous, [213, index % 2 ? 24 : 79, 49, previous.z, "stone"]));
  }
}

export function createRun(level: Level | null, seed = 1): Run {
  const world = level?.world ?? "garden";
  const base = start(world);
  const run: Run = {
    mode: level ? level.id === 0 ? "tutorial" : "journey" : "endless", level: level?.id ?? -1,
    name: level?.name ?? "Endless", world, seed: seed >>> 0, random: seed >>> 0,
    platforms: [base], current: 0, elapsed: 0, arrived: 0, started: 0, stage: "ready",
    stats: { score: 0, jumps: 0, perfect: 0, streak: 0, combo: 0, lights: 0, accuracy: 0 },
    offset: { x: 0, y: 0 }, player: { x: 0, y: 0, z: base.z }, flight: null, miss: null, settle: 0, charge: 0, finish: false,
  };
  if (level) {
    for (const step of level.steps) run.platforms.push(makePlatform(run.platforms.at(-1)!, step));
  } else extend(run);
  return run;
}

export const currentPlatform = (run: Run) => run.platforms.find((p) => p.id === run.current)!;
export const nextPlatform = (run: Run) => run.platforms.find((p) => p.id === run.current + 1);

function plannedLanding(run: Run) {
  const target = nextPlatform(run);
  if (!target) return null;
  const source = currentPlatform(run);
  const lift = liftFrom(source);
  const time = flightTime(source.z, target.z, lift);
  const ticks = Math.ceil(time * HZ);
  const aim = platformAt(target, run.elapsed + time * HZ);
  return { target, lift, time, aim, ticks, length: distance(aim, run.player) };
}

export function chargeGuide(run: Run) {
  const plan = plannedLanding(run);
  if (!plan) return null;
  const { target, length, ticks } = plan;
  const center = fraction(length);
  return { center, min: fraction(length - target.radius), max: fraction(length + target.radius),
    perfect: target.radius * PERFECT_RADIUS / (MAX_RANGE - MIN_RANGE),
    solid: phaseAt(target, run.elapsed - run.arrived + ticks).solid,
    ready: phaseAt(target, run.elapsed - run.arrived + ticks + Math.round(center * CHARGE_MS / 1000 * HZ) + 4).solid };
}

export function beginCharge(run: Run) {
  if (run.stage !== "ready") return false;
  run.stage = "charging";
  run.charge = 0;
  return true;
}

export function cancelCharge(run: Run) {
  if (run.stage === "charging") {
    run.stage = "ready";
    run.charge = 0;
  }
}

export function release(run: Run, ms: number): Event | null {
  if (run.stage !== "charging") return null;
  const plan = plannedLanding(run);
  if (!plan) return null;
  const { aim, time, lift, length } = plan;
  const velocity = range(chargeFraction(ms)) / (time * Math.max(1, length));
  run.flight = { from: { x: run.player.x, y: run.player.y }, z: run.player.z,
    vx: (aim.x - run.player.x) * velocity, vy: (aim.y - run.player.y) * velocity, lift, landing: time, time: 0 };
  run.stage = "flight";
  run.started = run.elapsed;
  return { type: "launch" };
}

function position(flight: Flight, t: number) {
  return { x: flight.from.x + flight.vx * t, y: flight.from.y + flight.vy * t,
    z: flight.z + flight.lift * t - GRAVITY * t * t / 2 };
}

function land(run: Run, target: Platform, at: Point & { z: number }, anchor: Point, error: number, events: Event[]) {
  run.offset = { x: at.x - anchor.x, y: at.y - anchor.y };
  run.current++;
  run.arrived = run.elapsed;
  run.player = at;
  run.stage = "landing";
  run.settle = 15;
  run.flight = null;
  const stats = run.stats;
  stats.jumps++;
  stats.accuracy += 1 - clamp(error / target.radius, 0, 1);
  const perfect = error <= target.radius * PERFECT_RADIUS;
  stats.streak = perfect ? stats.streak + 1 : 0;
  const multiplier = Math.min(5, stats.streak);
  if (perfect) stats.perfect++;
  stats.combo = Math.max(stats.combo, stats.streak);
  const points = perfect ? 200 * multiplier : 100;
  stats.score += points;
  events.push({ type: perfect ? "perfect" : "land", points, id: target.id });
  if (run.mode === "endless") {
    run.platforms = run.platforms.filter((platform) => platform.id >= run.current - 3);
    extend(run);
  } else run.finish = run.current === run.platforms.at(-1)!.id;
}

export function stepRun(run: Run, events: Event[]) {
  if (run.stage === "complete" || run.stage === "failed") return;
  run.elapsed++;
  const flight = run.flight;
  if (!flight) {
    const source = currentPlatform(run);
    const anchor = platformAt(source, run.elapsed);
    run.player = { x: anchor.x + run.offset.x, y: anchor.y + run.offset.y, z: source.z };
    if (run.stage === "landing" && --run.settle === 0) {
      run.stage = run.finish ? "complete" : "ready";
      if (run.finish) events.push({ type: "complete" });
    }
    return;
  }
  flight.time = (run.elapsed - run.started) / HZ;
  run.player = position(flight, flight.time);
  if (run.stage === "falling") {
    if (run.player.z < -92) {
      run.stage = "failed";
      events.push({ type: "failed", miss: run.miss! });
    }
    return;
  }
  const target = nextPlatform(run)!;
  if (target.light && !target.light.taken && distance(run.player, target.light) <= 27 &&
      Math.abs(run.player.z - target.light.z) <= 31) {
    target.light.taken = true;
    run.stats.lights++;
    run.stats.score += 50;
    events.push({ type: "light", id: target.id, points: 50 });
  }
  if (flight.time < flight.landing) return;
  const touchdownTick = run.started + flight.landing * HZ;
  const anchor = platformAt(target, touchdownTick);
  const at = position(flight, flight.landing);
  const error = distance(at, anchor);
  const solid = phaseAt(target, Math.ceil(touchdownTick) - run.arrived).solid;
  if (error <= target.radius && solid) {
    land(run, target, at, anchor, error, events);
    return;
  }
  run.miss = error <= target.radius ? "faded" : distance(flight.from, at) < distance(flight.from, anchor) ? "short" : "long";
  run.stage = "falling";
  run.stats.streak = 0;
  events.push({ type: "fall", miss: run.miss });
}
