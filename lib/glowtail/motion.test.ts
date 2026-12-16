import test from "node:test";
import assert from "node:assert/strict";
import { OnlineMotion } from "../../components/glowtail/motion";
import { HZ, World, speed, delta, energyPercent } from "./core";
import { Metrics } from "./metrics";
import type { Frame } from "./progress";

const dt = 1000 / HZ;
const frame = (tick: number, x = 500): Frame => ({
  tick,
  serverTime: Math.round(50000 + tick * dt),
  energy: 100,
  exhausted: false,
  focus: "self",
  time: 0,
  ranked: false,
  bodies: [
    [x, 500, 0, 100, 0, 0, 1, x, 500, x - 5, 500],
    [x + 120, 550, 0, 100, 0, 0, 1, x + 120, 550, x + 115, 550],
  ],
  ids: ["self", "peer"],
  life: [0, 0],
  ack: 0,
  input: [0, false],
  exact: [x, 500],
});
test("unacknowledged turns replay the shared Solo substeps and energy once", () => {
  const w = new World(841, false);
  const s = w.spawn("self", "a", 0)!;
  s.a = 0;
  s.target = Math.PI / 2;
  s.push = true;
  const f = frame(0, s.x);
  f.exact = [s.x, s.y];
  const m = new OnlineMotion();
  m.link.ping(3 * dt);
  m.send({ n: 1, a: s.target, b: true, at: 900 });
  m.ingest(f, "self", [], 1000);
  for (let i = 1; i <= 3; i++) w.step();
  const pose = m.paint(1000, s.target, true)!.focus;
  assert.ok(Math.hypot(pose.x - s.x, pose.y - s.y) < 1e-6);
  assert.ok(Math.abs(delta(pose.a, s.a)) < 1e-6);
  assert.equal(pose.boost, true);
  const ack = frame(3, s.x);
  ack.energy = energyPercent(s);
  ack.ack = 1;
  ack.input = [s.target, false];
  ack.exact = [s.x, s.y];
  ack.bodies[0][2] = s.a;
  m.ingest(ack, "self", [], 1100);
  // Acknowledged Boost cannot reappear after the host stops accepting it.
  assert.equal(m.paint(1100, s.target, false)!.focus.boost, false);
  const left = m.paint(1116, Math.PI, false)!.focus;
  assert.ok(delta(left.a, s.a) > 0.1);
});
test("adaptive playback holds after 95ms, then recovers without a map-wide blend", () => {
  const m = new OnlineMotion();
  const peer = (t: number) =>
    m.paint(t, 0, false)!.bodies.find((s) => s.id === "peer")!;
  m.ingest(frame(0), "self", [], 1000);
  peer(1000);
  for (let i = 1; i <= 12; i++) {
    m.ingest(frame(i, 500 + (speed(100) * i) / HZ), "self", [], 1000 + i * dt);
    peer(1000 + i * dt);
  }
  const last = 620 + (speed(100) * 12) / HZ;
  const interpolated = peer(1401);
  assert.ok(interpolated.x < last - 15 && interpolated.x > last - 45);
  for (let now = 1410; now <= 1800; now += 10) peer(now);
  const held = peer(1801).x;
  assert.ok(Math.abs(held - last - speed(100) * 0.095) < 1e-5);
  assert.equal(peer(1860).x, held);
  assert.equal(m.link.gaps, 1);
  const prior = m.link.buffer;
  m.ingest(frame(26, 500 + (speed(100) * 26) / HZ), "self", [], 1865);
  assert.ok(Math.abs(peer(1865).x - held) < 15);
  assert.equal(m.link.metrics.report().underrunMs.n, 1);
  m.ingest(frame(27, 500 + (speed(100) * 27) / HZ), "self", [], 2030);
  assert.ok(m.link.buffer > prior && m.link.buffer <= 210);
  const respawn = frame(28, 3400);
  respawn.life = [28, 28];
  m.ingest(respawn, "self", [], 2070);
  assert.equal(peer(2070).x, 3520);
  const view = m.paint(2071, 0, false)!;
  assert.ok(view.focus.x >= 3400 && view.focus.x < 3500);
  const warp = frame(29, 910);
  warp.life = [28, 28];
  m.ingest(warp, "self", [], 2100);
  assert.equal(peer(2100).x, 1030);
});
test("death, life epochs and reconnect discard stale bodies, inputs and food", () => {
  const m = new OnlineMotion();
  const f = frame(2);
  f.pickups = {
    reset: true,
    add: [10, 1, 2, 3, 24, 11, 4, 5, 2, 11],
    remove: [],
  };
  m.ingest(f, "self", [], 500);
  assert.deepEqual(m.paint(500, 0, false)!.food, [1, 2, 3, 24, 4, 5, 2, 11]);
  const last = m.paint(507, 0, true)!.focus;
  m.eliminated();
  assert.equal(m.paint(509, 0, false)!.focus.x, last.x);
  assert.equal(
    m.paint(510, 0, false)!.bodies.some((s) => s.id === "self"),
    false,
  );
  const g = frame(4, 509);
  g.life = [4, 4];
  g.pickups = { add: [], remove: [10] };
  m.ingest(g, "self", [], 560);
  const view = m.paint(560, 0, false)!;
  assert.equal(view.snap, true);
  assert.equal(view.bodies.find((s) => s.id === "peer")!.x, 629);
  assert.deepEqual(view.food, [4, 5, 2, 11]);
  m.reset();
  assert.equal(m.paint(600, 0, true), undefined);
  const legacy = frame(1, 820);
  delete legacy.ack;
  delete legacy.life;
  delete legacy.input;
  delete legacy.exact;
  legacy.food = [8, 9, 2, 4];
  m.ingest(legacy, "self", [], 650);
  const next = m.paint(650, 0, false)!;
  assert.deepEqual(next.food, legacy.food);
  assert.equal(next.focus.boost, false);
  assert.equal(next.snap, true);
});
test("bounded diagnostics evict obsolete spikes and preserve percentiles", () => {
  const m = new Metrics(100);
  m.record("delay", 999);
  for (let i = 100; i > 0; i--) m.record("delay", i);
  assert.deepEqual(m.report().delay, {
    n: 100,
    p50: 50,
    p95: 95,
    p99: 99,
    max: 100,
  });
});
