import {
  HZ,
  RULES,
  advanceHead,
  movePart,
  updateBoost,
  fullEnergy,
  delta,
  bound,
  speed,
  type Body,
  type Motion,
  type Point,
} from "../../lib/glowtail/core";
import type { Frame, Entry } from "../../lib/glowtail/progress";
import { Metrics } from "../../lib/glowtail/metrics";
import type { View } from "./draw";

const tickMs = 1000 / HZ,
  partMs = tickMs / RULES.substeps;
type Control = { n: number; at: number; a: number; b: boolean };
type Pose = Body & { life?: number };
type Snapshot = { t: number; bodies: Map<string, Pose> };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function jump(a: Pose, b: Pose, ms: number) {
  return (
    a.id !== b.id ||
    a.life !== b.life ||
    dist(a, b) > Math.min(270, 32 + ms * 0.48)
  );
}
function offset(p: Pose, x: number, y: number, a = 0): Pose {
  if (Math.abs(x) + Math.abs(y) + Math.abs(a) < 0.001) return p;
  return {
    ...p,
    x: p.x + x,
    y: p.y + y,
    a: p.a + a,
    path: p.path.map((q) => ({ x: q.x + x, y: q.y + y })),
  };
}

// Server time is never used as a local wall clock. Track a lower envelope
// of arrival minus send time. Estimate age with half the measured RTT.
export class Link {
  readonly metrics = new Metrics();
  srtt = 0;
  private last = 0;
  private sent = 0;
  private floor = Infinity;
  private jitter = 0;
  private nextPing = 0;
  private waitingSince?: number;
  private frameAt = 0;
  private fpsStart = 0;
  private frames = 0;
  buffer = 120;
  delay = 0;
  gaps = 0;
  newRoom() {
    this.metrics.clear();
    this.srtt = 0;
    this.buffer = 120;
    this.jitter = 0;
    this.gaps = 0;
    this.restart();
  }
  restart() {
    this.last =
      this.frameAt =
      this.nextPing =
      this.fpsStart =
      this.frames =
      this.delay =
        0;
    this.waitingSince = undefined;
    this.floor = Infinity;
  }
  ping(ms: number) {
    this.waitingSince = undefined;
    this.metrics.record("rtt", ms);
    this.srtt = this.srtt ? mix(this.srtt, ms, 0.14) : ms;
    this.metrics.record("smoothedRtt", this.srtt);
  }
  render(now: number, ping: () => void) {
    if (this.frameAt) {
      this.frames++;
      const dt = now - this.frameAt;
      this.metrics.record("frameMs", dt);
      this.metrics.record("frameSpikeMs", Math.max(0, dt - 1000 / 60));
    } else this.fpsStart = now;
    this.frameAt = now;
    if (now - this.fpsStart >= 500) {
      this.metrics.record("fps", (1000 * this.frames) / (now - this.fpsStart));
      this.fpsStart = now;
      this.frames = 0;
    }
    // The Colyseus ping API has a single outstanding callback.
    if (
      now >= this.nextPing &&
      (this.waitingSince === undefined || now - this.waitingSince > 4000)
    ) {
      this.nextPing = now + 750;
      this.waitingSince = now;
      ping();
    }
  }
  receive(frame: Frame, now: number) {
    const m = this.metrics;
    if (this.last) {
      const d = now - this.last,
        j = Math.abs(d - (frame.serverTime - this.sent));
      this.jitter = mix(this.jitter, Math.min(140, j), 0.15);
      m.record("arrivalMs", d);
      m.record("jitterMs", j);
      const target = bound(105 + this.jitter * 2.5, 105, 210);
      this.buffer = mix(
        this.buffer,
        target,
        target > this.buffer ? 0.4 : 0.035,
      );
    }
    const sample = now - frame.serverTime;
    this.floor = Math.min(sample, this.floor + 0.06);
    this.delay = bound(sample - this.floor, 0, 1500);
    if (this.srtt)
      m.record(
        "estimatedAgeMs",
        this.delay + this.srtt / 2 + (frame.phaseMs || 0),
      );
    m.record("bufferMs", this.buffer);
    this.last = now;
    this.sent = frame.serverTime;
  }
}

// These rooms exchange message snapshots, not schema patches/defineInput.
// Rewind only motion; collisions, pickups, mass, scoring and death stay on the host.
class Prediction {
  private commands: Control[] = [];
  private state?: Motion;
  private clock = 0;
  private sub = 0;
  private received = 0;
  private x = 0;
  private y = 0;
  private angle = 0;
  private shownAt = 0;
  private ack = 0;
  constructor(private link: Link) {}
  send(cmd: Control) {
    this.commands.push(cmd);
    if (this.commands.length > 90) this.commands.shift();
  }
  private run(until: number, a: number, b: boolean) {
    const s = this.state!;
    s.target = a;
    s.push = b;
    while (this.clock + partMs <= until + 1e-6) {
      if (this.sub === 0) updateBoost(s);
      movePart(s);
      this.clock += partMs;
      this.sub = (this.sub + 1) % RULES.substeps;
    }
  }
  private preview(now: number) {
    const s = this.state!,
      copy = { ...s };
    if (this.sub === 0) updateBoost(copy);
    advanceHead(copy, bound((now - this.clock) / partMs, 0, 1));
    // Keep the last integrated sample at the neck; the fractional preview
    // never modifies history or spends energy.
    copy.path = [{ x: copy.x, y: copy.y }, ...s.path];
    return copy;
  }
  reconcile(body: Pose, f: Frame, now: number) {
    const rtt = this.link.srtt || 90;
    const old = this.state;
    const end = now;
    const lag = bound(rtt + this.link.delay + (f.phaseMs || 0), 0, 750);
    const start = end - lag;
    let previous: Pose | undefined;
    if (old && now - this.received < 650) {
      const previousTime = Math.min(now, this.received + 400);
      this.run(previousTime, old.target, old.push);
      previous = this.preview(previousTime);
    }
    const ack = f.ack;
    if (ack !== undefined) this.ack = ack;
    let target = f.input?.[0] ?? body.a,
      push = f.input?.[1] ?? body.boost;
    // Legacy Railway has no seq echo. Approximate its cut using RTT and
    // excess transit time. The candidate always uses the real sequence.
    while (
      this.commands.length &&
      (ack !== undefined
        ? this.commands[0].n <= this.ack
        : this.commands[0].at <= start)
    ) {
      const c = this.commands.shift()!;
      if (!f.input) {
        target = c.a;
        push = c.b;
      }
    }
    this.clock = start;
    this.sub = 0;
    this.received = now;
    this.state = {
      ...body,
      path: body.path.slice(),
      energy: Math.round((f.energy * fullEnergy) / 100),
      exhausted: f.exhausted,
      defend: false,
      regions: 0,
      boosts: 0,
      target,
      push,
    };
    for (const cmd of this.commands) {
      this.run(Math.min(cmd.at, end), target, push);
      target = cmd.a;
      push = cmd.b;
    }
    this.run(end, target, push);
    const next = this.preview(end);
    if (previous && dist(previous, next) < 210) {
      this.link.metrics.record("predictionCorrection", dist(previous, next));
      this.x += previous.x - next.x;
      this.y += previous.y - next.y;
      this.angle = delta(this.angle + previous.a, next.a);
      if (Math.hypot(this.x, this.y) > 210) this.x = this.y = this.angle = 0;
    } else {
      this.x = this.y = this.angle = 0;
      this.shownAt = now;
    }
  }
  render(now: number, a: number, b: boolean) {
    if (!this.state) return;
    const t = Math.min(now, this.received + 400);
    this.run(t, a, b);
    const next = this.preview(t);
    const dt = bound(now - this.shownAt, 0, 80);
    this.shownAt = now;
    const distance = Math.hypot(this.x, this.y);
    // A correction must not reverse forward movement, even after a late packet.
    const scale = Math.max(
      Math.exp(-dt / 105),
      1 - (dt * 0.135) / (distance || 1),
    );
    this.x *= scale;
    this.y *= scale;
    this.angle *= Math.exp(-dt / 32);
    return offset(next, this.x, this.y, this.angle);
  }
}

function between(a: Pose, b: Pose, t: number): Pose {
  const path = b.path.map((p, i) => {
    const q = a.path[Math.min(i, a.path.length - 1)] || p;
    return { x: mix(q.x, p.x, t), y: mix(q.y, p.y, t) };
  });
  return {
    ...b,
    path,
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    a: a.a + delta(b.a, a.a) * t,
    mass: mix(a.mass, b.mass, t),
  };
}
function project(a: Pose, dt: number) {
  const d =
    (speed(a.mass) * (a.boost ? RULES.boost : 1) * Math.min(dt, 95)) / 1000;
  const x = a.x + Math.cos(a.a) * d,
    y = a.y + Math.sin(a.a) * d;
  return { ...a, x, y, path: [{ x, y }, ...a.path] };
}
export class OnlineMotion {
  readonly link = new Link();
  private local = new Prediction(this.link);
  private ring: Snapshot[] = [];
  private shown = new Map<string, Pose>();
  private offsets = new Map<string, Point>();
  private pickupMap = new Map<number, number[]>();
  private food: number[] = [];
  private play = 0;
  private base = Infinity;
  private lastRender = 0;
  private starving = false;
  private paintedTick = -1;
  private gapAt = 0;
  private focus?: Pose;
  private focusId = "";
  private seqTick = -1;
  private self = "";
  private body?: Pose;
  private needSnap = false;
  reset() {
    this.ring = [];
    this.shown.clear();
    this.offsets.clear();
    this.food = [];
    this.pickupMap.clear();
    this.local = new Prediction(this.link);
    this.play = this.lastRender = this.gapAt = 0;
    this.base = Infinity;
    this.seqTick = -1;
    this.focus = undefined;
    this.body = undefined;
    this.starving = false;
    this.needSnap = true;
    this.link.restart();
  }
  send(cmd: Control) {
    this.local.send(cmd);
  }
  eliminated() {
    // Hold the last rendered position while the death burst arrives. The
    // confirmed head may be a full RTT behind the position on the screen.
    this.focus = this.shown.get(this.self) ?? this.focus;
    this.body = undefined;
    this.local = new Prediction(this.link);
  }
  ingest(f: Frame, id: string, entries: Entry[], now: number) {
    if (f.tick <= this.seqTick) return;
    this.link.receive(f, now);
    const bodies = new Map<string, Pose>(),
      t = f.tick * tickMs;
    const names = new Map(entries.map((e) => [e.id, e.name]));
    for (let j = 0; j < f.ids.length; j++) {
      const key = f.ids[j],
        data = f.bodies[j],
        path: Point[] = [];
      for (let i = 7; i < data.length; i += 2)
        path.push({ x: data[i], y: data[i + 1] });
      const p: Pose = {
        id: key,
        name: names.get(key) || "",
        skin: data[6],
        flash: data[5],
        boost: !!data[4],
        mass: data[3],
        a: data[2],
        x: data[0],
        y: data[1],
        path,
        life: f.life?.[j],
      };
      if (key === id && f.exact) {
        [p.x, p.y] = f.exact;
        path[0] = { x: p.x, y: p.y };
      }
      bodies.set(key, p);
    }
    this.self = id;
    const me = bodies.get(id),
      prev = this.ring.at(-1);
    // Cut history as soon as a snake re-enters visibility or starts a new
    // life, even when both spawn locations happen to be close together.
    if (prev)
      for (const [key, current] of bodies) {
        const last = prev.bodies.get(key);
        if (!last || jump(last, current, t - prev.t)) {
          for (const s of this.ring) s.bodies.delete(key);
          this.shown.delete(key);
          this.offsets.delete(key);
          if (key === f.focus) this.needSnap = true;
        }
      }
    if (me) {
      if (this.body && jump(this.body, me, t - (prev?.t ?? t))) {
        this.local = new Prediction(this.link);
        this.needSnap = true;
      }
      this.local.reconcile(me, f, now);
    } else if (this.body) this.local = new Prediction(this.link);
    this.body = me;
    if (this.focusId !== f.focus) this.needSnap = true;
    this.focusId = f.focus;
    this.focus = bodies.get(f.focus) || this.focus;
    if (f.food) this.food = f.food;
    if (f.pickups) {
      const { reset, remove, add } = f.pickups;
      if (reset) this.pickupMap.clear();
      for (const i of remove) this.pickupMap.delete(i);
      for (let i = 0; i < add.length; i += 5)
        this.pickupMap.set(add[i], add.slice(i + 1, i + 5));
      this.food = [];
      for (const p of this.pickupMap.values()) this.food.push(...p);
    }
    this.seqTick = f.tick;
    this.ring.push({ t, bodies });
    if (this.ring.length > 16) this.ring.shift();
    if (!prev || t - prev.t > 900) {
      this.ring = [{ t, bodies }];
      this.play = t - this.link.buffer;
      this.base = now - t;
      this.offsets.clear();
      this.shown.clear();
      this.needSnap = true;
    }
    this.base = Math.min(now - t, this.base + 0.15);
    return me;
  }
  paint(now: number, direction: number, push: boolean): View | undefined {
    const latest = this.ring.at(-1);
    if (!latest || !this.focus) return;
    const dt = this.lastRender ? bound(now - this.lastRender, 0, 80) : 0;
    this.lastRender = now;
    const desired = now - this.base - this.link.buffer;
    const error = desired - (this.play + dt);
    if (Math.abs(error) > 440) {
      this.play = desired;
      this.offsets.clear();
      this.shown.clear();
    } else this.play += dt * bound(1 + error / 420, 0.86, 1.14);
    // Hold after a bounded lead. Resume at the normal rate as soon as
    // the interpolation queue fills instead of chasing every arrival.
    const gap = this.play > latest.t;
    const recovering = !gap && this.starving;
    const freshAfterGap = this.starving && this.paintedTick !== this.seqTick;
    this.paintedTick = this.seqTick;
    if (gap && !this.starving) {
      this.link.gaps++;
      this.gapAt = now;
    }
    if (recovering) this.link.metrics.record("underrunMs", now - this.gapAt);
    this.starving = gap;
    const target = Math.min(this.play, latest.t + 95);
    let k = this.ring.findIndex((s) => s.t >= target);
    if (k < 0) k = this.ring.length - 1;
    const hi = this.ring[k],
      lo = this.ring[Math.max(k - 1, 0)];
    const ratio = bound((target - lo.t) / (hi.t - lo.t || 1), 0, 1);
    const next = new Map<string, Pose>();
    const own = this.body ? this.local.render(now, direction, push) : undefined;
    if (own) next.set(own.id, own);
    for (const [key, current] of latest.bodies) {
      if (key === this.self) continue;
      const b = hi.bodies.get(key),
        a = lo.bodies.get(key);
      // A discontinuity invalidates all older samples for this entity.
      let body = b ?? current;
      if (!b) {
        for (let i = k + 1; i < this.ring.length; i++) {
          const first = this.ring[i].bodies.get(key);
          if (first) {
            body = first;
            break;
          }
        }
      }
      if (b && !jump(b, current, latest.t - hi.t)) {
        if (target > hi.t) body = project(b, target - hi.t);
        else if (a && !jump(a, b, hi.t - lo.t)) body = between(a, b, ratio);
        else body = b;
      }
      const last = this.shown.get(key);
      if (last && !jump(last, body, freshAfterGap ? 300 : Math.max(dt, 100))) {
        if (recovering || freshAfterGap)
          this.offsets.set(key, { x: last.x - body.x, y: last.y - body.y });
        const p = this.offsets.get(key);
        if (p) {
          const ease = Math.exp(-dt / 80);
          p.x *= ease;
          p.y *= ease;
          body = offset(body, p.x, p.y);
          if (Math.hypot(p.x, p.y) < 0.1) this.offsets.delete(key);
        }
      } else this.offsets.delete(key);
      next.set(key, body);
    }
    for (const key of this.offsets.keys())
      if (!next.has(key)) this.offsets.delete(key);
    this.shown = next;
    const focus = next.get(this.focusId) || this.focus;
    const snap = this.needSnap;
    this.needSnap = false;
    return {
      bodies: [...next.values()],
      focus,
      tick: this.seqTick,
      food: this.food,
      smoothed: true,
      snap,
    };
  }
}
