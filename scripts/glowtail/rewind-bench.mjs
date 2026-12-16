// Run with node --import tsx scripts/glowtail/rewind-bench.mjs.
// Replay identical scripted steering against the unmodified zero-transit
// World. These are designed near misses and contacts, not live player error rates.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { World, HZ, speed, RULES } = require("../../lib/glowtail/core.ts");
const {
  CollisionHistory,
  LinkBudget,
} = require("../../server/glowtail/rewind.ts");
const dt = 1000 / HZ,
  pi = Math.PI;
const rounded = (n) => +n.toFixed(3);
const pct = (n, total) => rounded((n * 100) / total);
const summary = (a) => {
  if (!a.length) return null;
  a.sort((x, y) => x - y);
  const at = (q) => rounded(a[Math.ceil(a.length * q) - 1]);
  return {
    n: a.length,
    p50: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    max: at(1),
  };
};
// Run this separately from the paced WS test so Windows can also sample CPU
// across a continuous stretch of work instead of sub-millisecond bursts.
// No network, clients, sleeps, or changes to the simulation clock.
if (process.argv[2] === "--cpu") {
  const cap = Number(process.argv[3]);
  assert.ok(cap === 0 || cap === 100);
  const w = new World(839),
    h = new CollisionHistory(cap),
    commands = new Map();
  const snakes = Array.from({ length: RULES.max }, (_, i) => {
    const s = w.spawn(String(i), String(i), 0);
    const x = 600 + (i % 6) * 1000,
      y = 600 + Math.floor(i / 6) * 1000;
    Object.assign(s, { x, y, a: 0, target: 0 });
    s.path = Array.from({ length: 35 }, (_, j) => ({ x: x - 5 * j, y }));
    return s;
  });
  w.rebuild();
  function tick() {
    const now = (w.tick + 1) * dt;
    commands.clear();
    snakes.forEach((s, i) => {
      if ((i + w.tick) % 2) return;
      const angle = ((i % 3 ? 1 : -1) * 2 * pi * w.tick) / 60;
      s.target = Math.atan2(Math.sin(angle), Math.cos(angle));
      s.push = (w.tick + 60 * i) % 420 < 60;
      commands.set(s.id, {
        received: now - 18,
        credit: [25, 75, 125, 150][Math.floor(i / 2) % 4],
      });
    });
    h.step(w, now, commands);
    assert.equal(w.deaths.length, 0);
  }
  for (let i = 0; i < 420; i++) tick();
  const measured = 3360,
    before = h.stats.accepted,
    cpu = process.cpuUsage(),
    start = performance.now();
  for (let i = 0; i < measured; i++) tick();
  const elapsed = performance.now() - start,
    usage = process.cpuUsage(cpu);
  console.log(
    JSON.stringify({
      cap,
      snakes: snakes.length,
      measured,
      accepted: h.stats.accepted - before,
      wallMsPerTick: rounded(elapsed / measured),
      cpuMsPerTick: rounded((usage.user + usage.system) / 1000 / measured),
    }),
  );
  process.exit(0);
}
const count = Number(process.argv[2] || 120);
const seed = Number(process.argv[3] || 914720);
const continuous = process.argv.includes("--continuous");
let rng = seed;
const roll = () =>
  (rng = (Math.imul(1664525, rng) + 1013904223) >>> 0) / 4294967296;
const profiles = [
  [50, 50],
  [150, 150],
  [100, 250],
  [50, 300],
  [50, 500],
  [50, 700],
  [50, 900],
];
const cases = [];
for (let i = 0; i < count; i++) {
  const type = ["head", "body", "cross"][i % 3],
    impact = 15 + Math.floor(roll() * 9),
    boost = i % 4 < 2;
  const d = (dt * speed(100) * (boost ? RULES.boost : 1)) / 1000,
    travel = d * impact;
  const offset = roll() * 60 - 30;
  const start =
    type === "head"
      ? [
          [-travel - 10, 0, 0],
          [travel + 10, offset, pi],
        ]
      : type === "body"
        ? [
            [0, -travel - 20, pi / 2],
            [50 + roll() * 96 - travel, 0, 0],
          ]
        : [
            [-travel, 0, 0],
            [0, -travel + offset, pi / 2],
          ];
  const control = start.map((p, j) => ({
    turn: (impact - roll() * 10 - 1) * dt,
    a: p[2] + (roll() > 0.5 ? 1 : -1) * (0.38 + roll() * 2.56),
    phase: roll() * dt,
    steer: i % 7 !== 0 && (j === i % 2 || i % 5 === 0),
  }));
  cases.push({ i, impact, type, start, control, boost });
}
function play(c, rtts, cap, mirror) {
  const world = new World(3631 + c.i, false);
  const hist = new CollisionHistory(cap);
  const players = c.start.map(([x, y, a], i) => {
    const id = i ? "b" : "a",
      s = world.spawn(id, id, 0);
    Object.assign(s, { x: 3000 + x, y: 2200 + y, a, target: a, push: c.boost });
    s.path = Array.from({ length: 35 }, (_, k) => ({
      x: s.x - 5 * k * Math.cos(a),
      y: s.y - 5 * k * Math.sin(a),
    }));
    const rtt = rtts[mirror ? 1 - i : i];
    const spike = rtt >= 500;
    const base = spike ? 50 : rtt;
    const link = new LinkBudget();
    // Established round-trip samples and a continuous input stream.
    for (let n = -4; n <= 0; n++) link.observe(base, n * 450);
    for (let n = -12; n < 0; n++) link.receive(n * dt);
    const packets = [];
    let last = 0;
    const { turn, phase, steer, a: heading } = c.control[i];
    for (let j = 0; j < c.impact + 11; j++) {
      const sent = j * dt + phase;
      const late =
        spike && sent >= (c.impact - 10) * dt && sent <= (c.impact + 2) * dt;
      const arrival = Math.max(last, sent + (late ? rtt : base) / 2);
      // Also test successive headings from one continuous mouse gesture.
      // Keep the start, arc and sample times identical between both hosts.
      const progress = continuous
        ? Math.min(1, Math.max(0, (sent - turn) / (5 * dt)))
        : Number(sent >= turn);
      packets.push({
        arrival,
        target: !steer || !progress
          ? a
          : progress === 1
            ? heading
            : a + (heading - a) * progress,
      });
      last = arrival;
    }
    return { s, packets, link };
  });
  world.rebuild();
  const inputs = new Map();
  for (let k = 1; k <= c.impact + 10; k++) {
    const now = k * dt;
    inputs.clear();
    for (const { s, packets, link } of players) {
      if (s.death) continue;
      while (packets.length && packets[0].arrival <= now) {
        const p = packets.shift();
        s.target = p.target;
        inputs.set(s.id, link.receive(p.arrival));
      }
    }
    if (cap) hist.step(world, now, inputs);
    else world.step();
  }
  const results = players.map(({ s }) => ({
    dead: !!s.death,
    cause: s.cause,
    t: s.death,
    kills: s.kills,
  }));
  if (mirror) results.reverse();
  return { results, stats: hist.stats };
}
function compare(rtts, cap) {
  const timing = [],
    hits = [0, 0],
    misses = [0, 0],
    favored = [0, 0],
    survived = [0, 0],
    falseKills = [0, 0];
  const types = { head: [0, 0], body: [0, 0], cross: [0, 0] };
  let correct = 0,
    exact = 0,
    n = 0,
    accepted = 0,
    rejected = 0,
    maxDepth = 0;
  for (const c of cases) {
    const ideal = play(c, [0, 0], 0, false).results;
    for (const mirror of [false, true]) {
      const ref = mirror ? ideal.slice().reverse() : ideal;
      const { results, stats } = play(c, rtts, cap, mirror);
      assert.ok(stats.maxAgeMs <= cap + 0.0001 && stats.maxSteps <= 4);
      accepted += stats.accepted;
      rejected += stats.rejectedContact + stats.rejectedFood;
      maxDepth = Math.max(maxDepth, stats.maxAgeMs);
      const ok = results.every(
        (r, j) => r.cause === ref[j].cause && r.kills === ref[j].kills,
      );
      correct += +ok;
      exact += +(ok && results.every((r, j) => r.t === ref[j].t));
      n++;
      types[c.type][0] += +ok;
      types[c.type][1]++;
      results.forEach((r, j) => {
        const wanted = ref[j];
        if (r.dead && !wanted.dead) hits[j]++;
        if (!r.dead && wanted.dead) misses[j]++;
        if (r.kills > wanted.kills) falseKills[j]++;
        if ((!r.dead && wanted.dead) || r.kills > wanted.kills) favored[j]++;
        survived[j] += +!r.dead;
        if (r.dead && wanted.dead) timing.push(Math.abs(r.t - wanted.t) * dt);
      });
    }
  }
  const rates = (a) => a.map((x) => pct(x, n));
  return {
    rtts,
    cap,
    n,
    correctPct: pct(correct, n),
    sameTickPct: pct(exact, n),
    wrongPct: rates(hits.map((x, j) => x + misses[j])),
    falseDeathPct: rates(hits),
    falseSurvivalPct: rates(misses),
    extraKillPct: rates(falseKills),
    favorableErrorPct: rates(favored),
    survivalPct: rates(survived),
    matchingDeathTimeErrorMs: summary(timing),
    types,
    accepted,
    rejected,
    maxDepthMs: rounded(maxDepth),
  };
}
const rows = [];
for (const pair of profiles) {
  for (const cap of [0, 100, 4000 / HZ, 150]) {
    const row = compare(pair, cap);
    rows.push(row);
    console.log(
      pair.join("/"),
      rounded(cap),
      "match",
      row.correctPct,
      "wrong",
      row.wrongPct,
      "favorable",
      row.favorableErrorPct,
      "survive",
      row.survivalPct,
      "accepted",
      row.accepted,
    );
  }
}
fs.mkdirSync(".tools/glowtail", { recursive: true });
fs.writeFileSync(
  ".tools/glowtail/rewind-" + seed + (continuous ? "-continuous" : "") + ".json",
  JSON.stringify({ count, seed, continuous, rows }, null, 2),
);
