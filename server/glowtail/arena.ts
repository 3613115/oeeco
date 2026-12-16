import {
  Room,
  ServerError,
  type Client,
  type AuthContext,
} from "@colyseus/core";
import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  World,
  packPickup,
  burstOf,
  energyPercent,
  type Burst,
  HZ,
  RULES as R,
  order,
  points,
  reactions,
  result,
  type Snake,
  type Mode,
  type Result,
} from "../../lib/glowtail/core";
import { unlocked, type Frame, type Lobby } from "../../lib/glowtail/progress";
import type { Identity, Settlement } from "./store";
import { guestIdentity } from "./guest";
import { RoomPerformance } from "./performance";
import { readTuning } from "./tuning";

export const tuning = readTuning(process.env);
const steer = z
  .object({
    n: z.int().positive(),
    a: z.number().min(-Math.PI).max(Math.PI),
    b: z.boolean(),
    at: z.number(),
  })
  .strict();
const entry = z.object({
  smooth: z.literal(2).optional(),
  token: z.string().max(8192).optional(),
  guest: z.string().uuid(),
  skin: z.int().min(0).max(7),
  code: z.string().max(6).optional(),
});
type Member = Identity & {
  smooth: boolean;
  ack: number;
  target: number;
  push: boolean;
  visibleFood?: Set<number>;
  foodFocus?: string;
  full: boolean;
  skin: number;
  away: boolean;
  played: boolean;
  seq: number;
  last: number;
  bad: number;
  blocks: Set<string>;
  actions: Map<string, number>;
  run: string;
  watch: string;
  lastResult?: Result;
};
const attempts = new Map<string, number[]>();
// This single-process deployment permits only one active public seat per
// verified account, including while its connection is in the grace period.
const publicSeats = new Map<string, string>();
export function limited(ip: string, max = 40) {
  const now = Date.now();
  const times = (attempts.get(ip) || []).filter((t) => now - t < 30000);
  if (times.length >= max) return true;
  times.push(now);
  attempts.set(ip, times);
  if (attempts.size > 4096) attempts.delete(attempts.keys().next().value!);
  return false;
}
export class Arena extends Room {
  // The guest server has no database module. Only the account-enabled
  // launcher supplies a store. Guests have no uid and cannot qualify.
  protected store?: Pick<
    typeof import("./store"),
    "identify" | "report" | "settle"
  >;
  world = new World(randomInt(1, 2147483647));
  mode: Mode = "endless";
  friends = false;
  host = "";
  members = new Map<string, Member>();
  banned = new Set<string>();
  phase: Lobby["phase"] = "waiting";
  match: string = randomUUID();
  deadline = Infinity;
  countdown = 0;
  ranked = false;
  frameNo = 0;
  pendingBursts: Burst[] = [];
  // The isolated collision candidate consumes only already validated turns.
  protected acceptedMove?(id: string): void;
  protected simulate(w: World) {
    w.step();
  }
  carry = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private timings = new RoomPerformance();
  results = new Map<string, Result>();
  qualified() {
    return [...this.members.values()].filter((m) => m.uid && !m.away).length;
  }
  async onCreate(o: { mode?: string }) {
    this.friends = this.roomName === "friends";
    this.mode =
      this.roomName === "timed" || (this.friends && o.mode === "timed")
        ? "timed"
        : "endless";
    if (this.friends) {
      this.roomId = Array.from(
        { length: 6 },
        () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
      ).join("");
      await this.setPrivate(true);
    }
    this.maxClients = R.max;
    this.maxMessagesPerSecond = tuning.MESSAGES_PER_SECOND;
    this.patchRate = null;
    this.onMessage("move", (c, p) => {
      const m = this.members.get(c.sessionId),
        s = this.world.snakes.get(c.sessionId);
      if (!m || !s || s.death || m.away || this.phase !== "playing") return;
      const parsed = steer.safeParse(p);
      if (
        !parsed.success ||
        parsed.data.n <= m.seq ||
        parsed.data.n > m.seq + 240 ||
        Math.abs(Date.now() - parsed.data.at) > 2500
      ) {
        if (++m.bad === 12)
          console.warn("Discarded invalid controls", this.match, c.sessionId);
        if (m.bad > 100) {
          this.banned.add(m.key);
          c.leave(4003);
        }
        return;
      }
      // Only one movement step per tick. If packets bunch, use the newest
      // validated target instead of discarding the player's latest turn.
      m.seq = parsed.data.n;
      m.last = this.world.tick;
      if (parsed.data.b || Math.abs(parsed.data.a - s.target) > 0.01)
        m.played = true;
      s.target = parsed.data.a;
      s.push = parsed.data.b;
      this.acceptedMove?.(c.sessionId);
    });
    this.onMessage("act", (c, p) => this.act(c, p));
    // The room clock is pumped at ~16 ms. Its intervals quantize 50 ms
    // snapshots into uneven gaps. Schedule both rates on absolute deadlines.
    this.timings.start();
    const period = 1000 / HZ,
      sync = 1000 / R.sync;
    let last = performance.now(),
      next = last + sync;
    const pump = () => {
      const now = performance.now();
      if (now - last > 300) last = now - 300;
      while (now - last >= period) {
        last += period;
        const start = performance.now();
        const playing = this.phase === "playing";
        this.advance();
        if (playing) {
          this.timings.samples.record("tickDriftMs", start - last);
          this.timings.samples.record("tickMs", performance.now() - start);
        }
      }
      if (now >= next) {
        next += sync * (1 + Math.floor((now - next) / sync));
        if (this.phase === "playing") {
          const start = performance.now();
          this.carry = start - last;
          this.snapshots();
          this.timings.samples.record(
            "encodeAndSendMs",
            performance.now() - start,
          );
        }
      }
      this.timer = setTimeout(
        pump,
        Math.max(
          1,
          Math.ceil(Math.min(next, last + period) - performance.now()),
        ),
      );
    };
    this.timer = setTimeout(pump, period);
    // Membership changes broadcast immediately. Keep the live seat timestamp
    // fresh for older clients without resending the entire roster at 2 Hz.
    let pulses = 0;
    this.clock.setInterval(() => {
      if (this.phase !== "playing" || ++pulses % 8 === 0) this.lobby();
    }, 500);
  }
  async onAuth(c: Client, o: unknown, ctx: AuthContext) {
    const input = entry.safeParse(o);
    if (
      !input.success ||
      limited(ctx.ip || "local") ||
      (this.friends && this.members.size && input.data.code !== this.roomId)
    )
      throw new ServerError(403, "Check your invite or session");
    const v = input.data;
    if (!this.store && v.token) throw new ServerError(403, "Guest access only");
    const user = this.store
      ? await this.store.identify(v.token || "", v.guest).catch(() => {
          throw new ServerError(401, "Sign in again");
        })
      : guestIdentity(v.guest);
    const skin = user.uid
      ? unlocked(user.progress, v.skin)
        ? v.skin
        : 0
      : [4, 5].includes(v.skin)
        ? 0
        : v.skin;
    return { ...user, skin, smooth: v.smooth === 2 };
  }
  onJoin(
    c: Client,
    o: unknown,
    who: Identity & { skin: number; smooth: boolean },
  ) {
    if (
      this.banned.has(who.key) ||
      (!this.friends && who.uid && publicSeats.has(who.uid)) ||
      [...this.members.values()].some((m) => m.key === who.key) ||
      this.members.size >= R.max ||
      (this.mode === "timed" &&
        this.phase !== "waiting" &&
        !(this.friends && this.phase === "finished"))
    )
      throw new ServerError(403, "Unavailable or already playing");
    this.members.set(c.sessionId, {
      ...who,
      away: false,
      played: false,
      seq: 0,
      ack: 0,
      target: 0,
      push: false,
      full: true,
      last: -1,
      bad: 0,
      blocks: new Set(),
      actions: new Map(),
      run: randomUUID(),
      watch: "",
    });
    if (!this.host) this.host = c.sessionId;
    if (!this.friends) {
      if (who.uid) publicSeats.set(who.uid, c.sessionId);
      if (this.mode === "endless") this.phase = "playing";
      else if (!Number.isFinite(this.deadline))
        this.deadline = Date.now() + tuning.WAIT_SECONDS * 1000;
    }
    this.lobby();
  }
  onDrop(c: Client) {
    const m = this.members.get(c.sessionId);
    if (!m || this.banned.has(m.key)) return;
    m.away = true;
    const s = this.world.snakes.get(c.sessionId);
    if (s) {
      s.defend = true;
      s.push = false;
    }
    this.allowReconnection(c, tuning.RECONNECT_SECONDS).catch(() => {});
    this.lobby();
  }
  onReconnect(c: Client) {
    const m = this.members.get(c.sessionId);
    if (!m || this.banned.has(m.key)) {
      c.leave(4003);
      return;
    }
    m.away = false;
    m.last = -1;
    m.full = true;
    const s = this.world.snakes.get(c.sessionId);
    if (s) {
      s.defend = false;
      s.push = false;
      s.target = s.a;
    }
    c.send("resume", {
      seq: m.seq,
      at: Date.now(),
      phase: this.phase,
      result: this.results.get(c.sessionId) || m.lastResult,
    });
    this.lobby();
  }
  onLeave(c: Client) {
    const id = c.sessionId,
      m = this.members.get(id);
    if (!m) return;
    if (publicSeats.get(m.uid) === id) publicSeats.delete(m.uid);
    const s = this.world.snakes.get(id);
    if (this.phase === "playing" && s && !s.death) {
      this.world.eliminate(s, m.away ? "Disconnected" : "Retired");
      if (this.mode === "endless") this.endLife(s, m);
    }
    this.members.delete(id);
    if (this.mode === "endless") {
      this.world.snakes.delete(id);
      this.world.rebuild();
    }
    if (this.host === id)
      this.host =
        [...this.members].find(([, p]) => !p.away)?.[0] ||
        [...this.members.keys()][0] ||
        "";
    this.lobby();
  }
  lobby() {
    const now = Date.now(),
      qualified = this.qualified();
    if (!this.friends && this.phase === "waiting" && this.mode === "timed") {
      if (qualified < R.qualify) this.countdown = 0;
      else if (!this.countdown)
        this.countdown = Math.min(now + tuning.COUNTDOWN_SECONDS * 1000, this.deadline);
    }
    const data: Lobby = {
      phase: this.phase,
      mode: this.mode,
      code: this.friends ? this.roomId : "",
      host: this.host,
      remaining: Number.isFinite(this.deadline)
        ? Math.max(
            0,
            Math.ceil(((this.countdown || this.deadline) - now) / 1000),
          )
        : 0,
      qualified,
      ranked: this.ranked,
      members: [...this.members].map(([id, m]) => ({
        id,
        name: m.name,
        registered: !!m.uid,
        away: m.away,
      })),
    };
    this.broadcast("lobby", data);
  }
  act(c: Client, p: { kind: string; id: string; value: number }) {
    const id = c.sessionId,
      m = this.members.get(id);
    if (
      !m ||
      m.away ||
      !p ||
      ![
        "watch",
        "say",
        "block",
        "report",
        "start",
        "transfer",
        "remove",
        "close",
      ].includes(p.kind)
    )
      return;
    const now = Date.now();
    if (now < (m.actions.get(p.kind) || 0)) return;
    m.actions.set(
      p.kind,
      now + (p.kind === "report" ? tuning.REPORT_MS :
        p.kind === "say" ? tuning.REACTION_MS : tuning.ACTION_MS),
    );
    if (p.kind === "watch") {
      m.watch = typeof p.id === "string" ? p.id.slice(0, 40) : "";
      return;
    }
    if (!this.friends) return;
    const target = this.members.get(p.id);
    if (p.kind === "say" && Number.isInteger(p.value) && reactions[p.value]) {
      for (const peer of this.clients)
        if (!this.members.get(peer.sessionId)?.blocks.has(m.key))
          peer.send("reaction", m.name + "  ·  " + reactions[p.value]);
    }
    if (target && target !== m) {
      if (p.kind === "block") {
        m.blocks.add(target.key);
        c.send("notice", "Player muted");
      }
      if (p.kind === "report" && Number.isInteger(p.value)) {
        if (!this.store)
          return c.send("notice", "Reports disabled during the guest test");
        void this.store
          .report(
            this.match,
            m.key,
            target.key,
            ["Name", "Harassment", "Unfair play"][p.value] || "Other",
          )
          .then(() => c.send("notice", "Report received"))
          .catch(() => c.send("notice", "Report unavailable"));
      }
    }
    if (id !== this.host) return;
    if (p.kind === "start" && this.phase !== "playing") this.start();
    if (p.kind === "close") void this.disconnect(4000);
    if (target && target !== m) {
      if (p.kind === "transfer" && !target.away) this.host = p.id;
      if (p.kind === "remove") {
        this.banned.add(target.key);
        this.clients.getById(p.id)?.leave(4003);
      }
    }
    this.lobby();
  }
  spawn(id: string, m: Member) {
    const s = this.world.spawn(id, m.name, m.skin);
    if (s) {
      s.ranked =
        !this.friends && !m.away && !!m.uid && this.qualified() >= R.qualify;
      s.defend = m.away;
      m.played = false;
      m.full = true;
      m.run = randomUUID();
      m.lastResult = undefined;
      this.clients
        .getById(id)
        ?.send("born", { ranked: s.ranked, at: Date.now() });
    }
    return s;
  }
  start() {
    if (!this.members.size || this.phase === "playing") return;
    const timed = this.mode === "timed";
    if (this.phase === "finished" || this.world.snakes.size)
      this.world = new World(randomInt(1, 2147483647));
    this.results.clear();
    this.pendingBursts.length = 0;
    this.match = randomUUID();
    for (const [id, m] of this.members)
      if (!this.spawn(id, m)) {
        this.world = new World(randomInt(1, 2147483647));
        return;
      }
    this.world.balance(this.members.size);
    this.phase = "playing";
    this.ranked = !this.friends && this.qualified() >= R.qualify;
    if (timed) void this.lock();
    this.lobby();
  }
  endLife(s: Snake, m: Member) {
    const rank =
      1 +
      [...this.world.snakes.values()].filter((p) => !p.death && p.mass > s.mass)
        .length;
    const r = result(s, this.world.tick, false, this.friends, rank);
    r.idle = !m.played;
    m.lastResult = r;
    this.clients.getById(s.id)?.send("death", r);
    if (m.uid && m.played)
      void this.save([
        { uid: m.uid, run: m.run, mode: this.mode, r, kills: s.validKills },
      ]);
  }
  async save(batch: Settlement[]) {
    if (!this.store || !batch.length) return;
    try {
      await new Promise<void>((resolve) => setImmediate(resolve));
      await this.store.settle(batch);
      for (const [id, m] of this.members)
        if (batch.some((i) => i.uid === m.uid))
          this.clients.getById(id)?.send("saved", true);
    } catch {
      this.broadcast("notice", "Score service unavailable · result unverified");
    }
  }
  finish() {
    this.phase = "finished";
    const rows = [...this.world.snakes.values()].sort(order);
    const batch: Settlement[] = [];
    for (const [i, s] of rows.entries()) {
      const m = this.members.get(s.id);
      if (!m) continue;
      if (publicSeats.get(m.uid) === s.id) publicSeats.delete(m.uid);
      const r = result(
        s,
        this.world.tick,
        true,
        this.friends,
        i + 1,
        s.ranked && m.played ? points(i + 1) : 0,
      );
      r.idle = !m.played;
      this.results.set(s.id, r);
      if (m.uid && m.played)
        batch.push({
          uid: m.uid,
          run: this.match,
          mode: this.mode,
          r,
          kills: s.validKills,
        });
      this.clients.getById(s.id)?.send("finish", r);
    }
    void this.save(batch);
    if (this.friends) void this.unlock();
    this.lobby();
  }
  onDispose() {
    clearTimeout(this.timer);
    this.timings.finish();
    for (const [id, member] of this.members)
      if (publicSeats.get(member.uid) === id) publicSeats.delete(member.uid);
  }
  advance() {
    if (
      this.phase === "waiting" &&
      !this.friends &&
      Date.now() >= (this.countdown || this.deadline)
    )
      this.start();
    if (this.phase !== "playing") return;
    const w = this.world,
      timed = this.mode === "timed";
    if (!timed && w.tick % 6 === 0) {
      w.balance(this.members.size);
      for (const [id, m] of this.members) {
        const s = w.snakes.get(id);
        if (!m.away && (!s || (s.death && w.tick - s.death >= R.respawn)))
          this.spawn(id, m);
      }
    }
    for (const [id, m] of this.members) {
      const s = w.snakes.get(id);
      if (s && w.tick - m.last > 12) s.push = false;
      if (s && !s.death) {
        m.ack = m.seq;
        m.target = s.target;
        m.push = s.push;
      }
    }
    this.simulate(w);
    for (const s of w.deaths) {
      this.pendingBursts.push(burstOf(s));
      const m = this.members.get(s.id);
      if (!m) continue;
      if (timed) this.clients.getById(s.id)?.send("out", s.cause);
      else this.endLife(s, m);
    }
    if (
      timed &&
      (w.tick >= R.seconds * HZ || [...w.snakes.values()].every((s) => s.death))
    )
      this.finish();
  }
  snapshots() {
    if (this.phase !== "playing") return;
    const w = this.world,
      timed = this.mode === "timed",
      serverTime = Date.now();
    const list = [...w.snakes.values()].sort(order);
    const bursts = this.pendingBursts.splice(0);
    const refresh = ++this.frameNo % 4 === 0 || !!bursts.length;
    let entries: Frame["entries"];
    // Quantize each path once, then test the original samples against each
    // observer's viewport. No client receives an invisible snake's path.
    const paths = list
      .filter((s) => !s.death)
      .map((s) => {
        const data = [
          Math.round(s.x),
          Math.round(s.y),
          s.a,
          Math.round(s.mass),
          +s.boost,
          s.flash,
          s.skin,
        ];
        const points = [];
        let left = Infinity,
          right = -Infinity,
          top = Infinity,
          bottom = -Infinity;
        for (let i = 0; i < s.path.length; i++) {
          if (i > 10 && i % 3 && i !== s.path.length - 1) continue;
          const p = s.path[i];
          data.push(Math.round(p.x), Math.round(p.y));
          points.push(p);
          left = Math.min(left, p.x);
          right = Math.max(right, p.x);
          top = Math.min(top, p.y);
          bottom = Math.max(bottom, p.y);
        }
        return { s, data, points, left, right, top, bottom };
      });
    for (const c of this.clients) {
      const m = this.members.get(c.sessionId);
      if (!m || m.away) continue;
      const me = w.snakes.get(c.sessionId);
      if (!me) continue;
      const watch = w.snakes.get(m.watch);
      const focus =
        me.death && timed ? (watch && !watch.death ? watch : list[0]) : me;
      // A spectator may switch to a completely different viewport between scans.
      if (m.foodFocus !== focus.id) {
        m.foodFocus = focus.id;
        m.full = true;
      }
      const frame: Frame = {
        energy: energyPercent(me),
        exhausted: me.exhausted,
        tick: w.tick,
        time: timed
          ? Math.ceil(R.seconds - w.tick / HZ)
          : Math.floor((w.tick - me.born) / HZ),
        ids: [],
        bodies: [],
        focus: focus.id,
        ranked: me.ranked,
        stats: [me.eaten, me.kills],
        serverTime,
      };
      if (m.smooth) {
        frame.ack = m.ack;
        frame.input = [m.target, m.push];
        frame.phaseMs = this.carry;
        frame.life = [];
        frame.exact = [me.x, me.y];
      }
      for (const p of paths) {
        if (
          p.right <= focus.x - 1090 ||
          p.left >= focus.x + 1090 ||
          p.bottom <= focus.y - 820 ||
          p.top >= focus.y + 820
        )
          continue;
        if (
          !p.points.some(
            (q) =>
              Math.abs(q.x - focus.x) < 1090 && Math.abs(q.y - focus.y) < 820,
          )
        )
          continue;
        frame.ids.push(p.s.id);
        frame.bodies.push(p.data);
        frame.life?.push(p.s.born);
      }
      if (refresh || m.full || !m.smooth) {
        frame.entries = entries ??= list.map((s) => ({
          id: s.id,
          name: s.name,
          skin: s.skin,
          mass: Math.floor(s.mass),
          dead: !!s.death,
          ai: !!s.ai,
          points: 0,
        }));
      }
      if (bursts.length)
        frame.bursts = bursts.filter((b) =>
          w.snakes
            .get(b.id)
            ?.path.some(
              (p) =>
                Math.abs(p.x - focus.x) < 1150 && Math.abs(p.y - focus.y) < 900,
            ),
        );
      // Pickups are immutable and the WebSocket is ordered. Reset the
      // observer's baseline on join, spawn or reconnect, including empty sets.
      if (
        this.frameNo % 4 === 0 ||
        frame.bursts?.length ||
        w.tick - me.born <= 2 ||
        m.full
      ) {
        const food: number[] = [];
        const prior = m.full ? undefined : m.visibleFood;
        const next = m.smooth ? new Set<number>() : undefined;
        w.pellets.near(focus, 1050, (f) => {
          if (Math.abs(f.y - focus.y) >= 800) return;
          if (next) {
            next.add(f.id);
            if (prior?.has(f.id)) return;
            food.push(f.id);
          }
          packPickup(food, f);
        });
        if (next) {
          const remove: number[] = [];
          if (prior) for (const id of prior) if (!next.has(id)) remove.push(id);
          if (!prior || food.length || remove.length)
            frame.pickups = { reset: !prior, add: food, remove };
          m.visibleFood = next;
        } else frame.food = food;
        m.full = false;
      } else if (m.visibleFood) {
        // Between 5 Hz visibility scans, check only IDs already sent to this
        // observer. A missing ID is final (collected or expired). An ID still
        // in the world may simply have left the viewport.
        for (const id of m.visibleFood) {
          if (w.food.has(id)) continue;
          m.visibleFood.delete(id);
          frame.pickups ??= { add: [], remove: [] };
          frame.pickups.remove.push(id);
        }
      }
      c.send("frame", frame);
    }
  }
}
