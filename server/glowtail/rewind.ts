import {
  World,
  HZ,
  speed,
  radius,
  sq,
  RULES,
  type Snake,
} from "../../lib/glowtail/core";

const HISTORY_MS = 300;
const STEP = 1000 / HZ;
export type SteeringReceipt = { received: number; credit: number };
type Sample = { snake: Snake; speed: number };
type Snapshot = {
  at: number;
  tick: number;
  players: Map<string, Sample>;
  barrier: boolean;
  collectors: Snake[];
};

// Points in World are immutable. Only the array containing the points changes.
// Keeping the full, unquantized path matters at the tail and during a tight turn.
function sample(s: Snake): Sample {
  return {
    snake: { ...s, path: s.path.slice() },
    speed: speed(s.mass) * (s.boost ? RULES.boost : 1),
  };
}
function sameLife(a: Snake, b: Snake) {
  return (
    a.id === b.id &&
    a.born === b.born &&
    a.defend === b.defend &&
    a.ai === b.ai &&
    !a.death &&
    !b.death
  );
}

// RTT is measured with server-issued WebSocket challenges. Never trust the
// client's timestamp, claimed ping or choice of snapshot. A long silence,
// stale probe or burst disables compensation until the link settles.
export class LinkBudget {
  private samples: number[] = [];
  private sampled = -Infinity;
  private packet = -Infinity;
  private suspendedUntil = -Infinity;
  observe(ms: number, now: number) {
    if (!Number.isFinite(ms) || ms < 0) return;
    if (now - this.sampled > 2600) this.samples = [];
    this.sampled = now;
    if (ms > 360) {
      this.suspendedUntil = now + 1500;
      return;
    }
    this.samples.push(ms);
    if (this.samples.length > 10) this.samples.shift();
  }
  receive(now: number): SteeringReceipt {
    const gap = now - this.packet;
    if (gap > 160 || gap < 0) this.suspendedUntil = now + 200;
    this.packet = now;
    const ok =
      this.samples.length >= 3 &&
      now >= this.suspendedUntil &&
      now - this.sampled <= 1800;
    return { received: now, credit: ok ? Math.min(...this.samples) / 2 : 0 };
  }
}

// No death, kill, loot, energy, rank, RNG or clock is rolled back. Only late
// steering can change an uncommitted stretch of movement. All participants
// are replayed together. A conflict rejects the complete proposed timeline.
export class CollisionHistory {
  private frames: Snapshot[] = [];
  private world?: World;
  private lastApplied = new Map<string, number>();
  private scratch = new World(0, false);
  readonly stats = {
    attempts: 0,
    accepted: 0,
    steps: 0,
    maxAgeMs: 0,
    maxSteps: 0,
    rejectedContact: 0,
    rejectedFood: 0,
    barriers: 0,
  };
  constructor(readonly limitMs: number) {
    if (!Number.isFinite(limitMs) || limitMs < 0 || limitMs > 150)
      throw Error("Invalid collision rewind limit");
  }
  get size() {
    return this.frames.length;
  }
  get span() {
    return this.frames.length ? this.frames.at(-1)!.at - this.frames[0].at : 0;
  }
  reset() {
    this.frames.length = 0;
    this.lastApplied.clear();
    this.world = undefined;
  }
  // Frames are indexed by *completed* tick. The frame immediately before
  // the chosen contact interval is only a movement integration seed.
  private record(w: World, at: number) {
    const previous = this.frames.at(-1);
    const players = new Map<string, Sample>(),
      collectors: Snake[] = [];
    // Expiration and procedural resource changes happen every 15th tick.
    let barrier = !previous || !!w.deaths.length || w.tick % 15 === 0;
    for (const s of w.snakes.values()) {
      if (s.death) continue;
      const old = previous?.players.get(s.id)?.snake;
      if (!old || !sameLife(old, s)) barrier = true;
      const pose = sample(s);
      if (old && (s.mass !== old.mass || s.eaten !== old.eaten))
        collectors.push(pose.snake);
      players.set(s.id, pose);
    }
    if (previous?.players.size !== players.size) barrier = true;
    if (barrier) this.stats.barriers++;
    this.frames.push({ at, tick: w.tick, players, barrier, collectors });
  }
  step(w: World, now: number, commands: ReadonlyMap<string, SteeringReceipt>) {
    if (!this.limitMs) {
      w.step();
      return;
    }
    const last = this.frames.at(-1);
    if (
      this.world !== w ||
      !last ||
      last.tick !== w.tick ||
      now < last.at ||
      now - last.at > STEP * 2.5 ||
      !this.matches(w, last)
    ) {
      this.reset();
      this.world = w;
    }
    while (
      this.frames.length &&
      (this.frames[0].at < now - HISTORY_MS - 1e-6 ||
        this.frames[0].tick < w.tick - 9)
    )
      this.frames.shift();
    if (commands.size && this.frames.length > 1) this.correct(w, now, commands);
    w.step();
    this.record(w, now);
  }
  private matches(w: World, last: Snapshot) {
    let n = 0;
    for (const s of w.snakes.values()) {
      if (s.death) continue;
      const old = last.players.get(s.id)?.snake;
      if (
        !old ||
        !sameLife(s, old) ||
        s.mass !== old.mass ||
        s.x !== old.x ||
        s.y !== old.y ||
        s.a !== old.a
      )
        return false;
      n++;
    }
    return n === last.players.size;
  }
  private correct(
    w: World,
    now: number,
    commands: ReadonlyMap<string, SteeringReceipt>,
  ) {
    const frames = this.frames,
      end = frames.length - 1;
    const edits = new Map<string, { index: number; target: number }>();
    let first = end + 1;
    const maxSteps = Math.floor(this.limitMs / STEP + 1e-6);
    for (const [id, cmd] of commands) {
      const s = w.snakes.get(id),
        prior = frames[end].players.get(id)?.snake;
      if (
        !s ||
        !prior ||
        s.ai ||
        s.defend ||
        s.death ||
        s.target === prior.target
      )
        continue;
      if (
        !Number.isFinite(cmd.received) ||
        cmd.received > now ||
        now - cmd.received > STEP * 2 ||
        !Number.isFinite(cmd.credit) ||
        cmd.credit <= 0
      ) {
        this.lastApplied.set(id, w.tick + 1);
        continue;
      }
      const cutoff = cmd.received - Math.min(this.limitMs, cmd.credit);
      let i = end + 1;
      while (i > 1 && end + 1 - i < maxSteps) {
        const h = frames[i - 1];
        if (
          h.barrier ||
          h.collectors.some((p) => p.id === id) ||
          h.at < cutoff ||
          now - h.at > this.limitMs + 1e-6 ||
          h.tick <= (this.lastApplied.get(id) ?? -1)
        )
          break;
        i--;
      }
      this.lastApplied.set(id, w.tick + 1);
      if (i > end) continue;
      edits.set(id, { index: i, target: s.target });
      first = Math.min(first, i);
    }
    if (!edits.size) return;
    this.stats.attempts++;
    const replay = this.scratch;
    replay.snakes.clear();
    replay.tick = frames[first - 1].tick;
    for (const [id, { snake }] of frames[first - 1].players) {
      // AI and defensive turns are already recorded. Replay their decisions
      // instead of running another random decision against a different grid.
      replay.snakes.set(id, {
        ...snake,
        path: snake.path.slice(),
        ai: undefined,
        defend: false,
      });
    }
    const changes: { frame: Snapshot; id: string; value: Sample }[] = [];
    for (let i = first; i <= end; i++) {
      const frame = frames[i];
      for (const [id, s] of replay.snakes) {
        const recorded = frame.players.get(id)!.snake,
          edit = edits.get(id);
        s.target = edit && edit.index <= i ? edit.target : recorded.target;
        s.push = recorded.push && !recorded.defend;
      }
      // Use the actual shared 3-substep collision resolver, including ties,
      // head vs body priority, borders and simultaneous multi-snake hits.
      replay.step();
      if (replay.deaths.length) {
        this.stats.rejectedContact++;
        // Scratch may now contain drops. Never reuse that world or export
        // its ledger into the authoritative world.
        this.scratch = new World(0, false);
        return;
      }
      // An unrelated pickup far away should not disable the whole room.
      // Restore the original mass on the exact tick it changed. A changed
      // trail must avoid every possible claim area of a removed pellet, even
      // pellets collected in a later tick of the replay.
      for (const owner of frame.collectors)
        replay.snakes.get(owner.id)!.mass = owner.mass;
      for (const [id, edit] of edits) {
        if (edit.index > i) continue;
        const pose = replay.snakes.get(id)!;
        let conflict = false;
        const reach = (radius(pose.mass) + 10) ** 2;
        w.pellets.near(pose, 40, (p) => {
          if (sq(pose, p) <= reach) conflict = true;
        });
        for (let future = i; future <= end && !conflict; future++) {
          for (const owner of frames[future].collectors) {
            if (
              sq(pose, owner) <=
              (radius(pose.mass) + radius(owner.mass) + 20) ** 2
            )
              conflict = true;
          }
        }
        if (conflict) {
          this.stats.rejectedFood++;
          return;
        }
        changes.push({ frame, id, value: sample(pose) });
      }
    }
    for (const { frame, id, value } of changes) frame.players.set(id, value);
    for (const [id, edit] of edits) {
      const actual = w.snakes.get(id)!,
        corrected = replay.snakes.get(id)!;
      actual.x = corrected.x;
      actual.y = corrected.y;
      actual.a = corrected.a;
      actual.path = corrected.path;
      actual.regions = corrected.regions;
      this.lastApplied.set(id, frames[edit.index].tick);
    }
    w.rebuild();
    this.stats.accepted++;
    this.stats.steps += end + 1 - first;
    this.stats.maxSteps = Math.max(this.stats.maxSteps, end + 1 - first);
    this.stats.maxAgeMs = Math.max(this.stats.maxAgeMs, now - frames[first].at);
  }
}
