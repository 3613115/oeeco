import test from "node:test";
import assert from "node:assert/strict";
import {
  World,
  HZ,
  fullEnergy,
  RULES,
  speed,
  type Snake,
} from "../../lib/glowtail/core";
import type { Client } from "@colyseus/core";
import type { Frame } from "../../lib/glowtail/progress";
import { OnlineMotion } from "../../components/glowtail/motion";
import { Arena } from "./arena";
import { guestIdentity } from "./guest";
import { CollisionHistory, LinkBudget, type SteeringReceipt } from "./rewind";

const dt = 1000 / HZ;
const empty = new Map<string, SteeringReceipt>();
function place(w: World, id: string, x: number, y: number, a = 0) {
  const s = w.spawn(id, id, 0)!;
  Object.assign(s, { x, y, a, target: a });
  s.path = Array.from({ length: 35 }, (_, i) => ({
    x: x - Math.cos(a) * i * 5,
    y: y - Math.sin(a) * i * 5,
  }));
  w.rebuild();
  return s;
}
function move(tick: number, ...ids: string[]) {
  return new Map(
    ids.map((id) => [id, { received: (tick - 0.2) * dt, credit: 150 }]),
  );
}
function run(w: World, h: CollisionHistory, n: number) {
  for (let i = 0; i < n; i++) h.step(w, (w.tick + 1) * dt, empty);
}
function outcome(s: Snake) {
  return [s.death, s.cause, s.kills, s.validKills, s.mass, s.energy];
}
test("300 ms history, 100 ms limit, shared Boost and 3 substeps, no duplicate travel", () => {
  const w = new World(17, false),
    ideal = new World(17, false),
    hist = new CollisionHistory(100);
  const a = place(w, "a", 1000, 1300),
    b = place(ideal, "a", 1000, 1300);
  a.push = b.push = true;
  run(w, hist, 19);
  for (let i = 0; i < 16; i++) ideal.step();
  assert.equal(hist.size, 10);
  assert.ok(Math.abs(hist.span - 300) < 1e-6);
  a.target = b.target = Math.PI / 2;
  hist.step(w, 20 * dt, move(20, "a"));
  for (let i = 0; i < 4; i++) ideal.step();
  assert.deepEqual(a, b);
  assert.equal(hist.stats.accepted, 1);
  assert.equal(hist.stats.maxSteps, 3);
  assert.ok(hist.stats.maxAgeMs <= 100.0001);
  assert.equal(a.energy, fullEnergy - 20 * RULES.rechargeSeconds);
  assert.throws(() => new CollisionHistory(151));
});
test("same-tick three-way head contact, simultaneous body hit, no duplicate drops", () => {
  for (const order of [
    ["a", "b", "c", "d"],
    ["d", "c", "b", "a"],
  ]) {
    const w = new World(18, false),
      hist = new CollisionHistory(100);
    // Three equidistant heads enter the contact radius on the same substep.
    for (const id of order) {
      const angle = ("abc".indexOf(id) * 2 * Math.PI) / 3;
      if (id === "d") place(w, id, 1100, 976, Math.PI / 2);
      else
        place(
          w,
          id,
          1000 + 16 * Math.cos(angle),
          1000 + 16 * Math.sin(angle),
          angle + Math.PI,
        );
    }
    run(w, hist, 1);
    for (const id of ["a", "b", "c"])
      assert.equal(w.snakes.get(id)?.cause, "Head to head");
    assert.equal(w.snakes.get("d")!.cause, "Hit a");
    assert.equal(w.deaths.length, 4);
    const orbs = w.food.size;
    const mass = w.looseMass;
    assert.ok(mass > 0 && mass <= 4 * RULES.starterDrop);
    hist.step(w, 2 * dt, move(2, ...order));
    assert.equal(w.deaths.length, 0);
    assert.equal(w.looseMass, mass);
    assert.equal(w.food.size, orbs);
  }
});
test("three late turns and a fourth body hit resolve once on the same authoritative tick", () => {
  const play = (limit: number, turnAt: number) => {
    const w = new World(209, false),
      h = new CollisionHistory(limit),
      distance = 16 + (4 * speed(RULES.initial)) / HZ;
    for (const [i, id] of ["a", "b", "c"].entries()) {
      const angle = (2 * Math.PI * i) / 3;
      place(
        w,
        id,
        1000 + distance * Math.cos(angle),
        1000 + distance * Math.sin(angle),
        angle + Math.PI,
      );
    }
    place(w, "d", 1100, 976 - (distance - 16), Math.PI / 2);
    run(w, h, turnAt - 1);
    for (const id of ["a", "b", "c"]) w.snakes.get(id)!.target += 0.06;
    h.step(w, turnAt * dt, move(turnAt, "c", "a", "b"));
    run(w, h, 5 - turnAt);
    assert.equal(w.deaths.length, 4);
    assert.deepEqual(
      [...w.snakes.values()].map((s) => [s.death, s.cause, s.validKills]),
      [
        [5, "Head to head", 1],
        [5, "Head to head", 0],
        [5, "Head to head", 0],
        [5, "Hit a", 0],
      ],
    );
    assert.equal(h.stats.accepted, limit ? 1 : 0);
    return { snakes: w.snakes, drops: w.food, mass: w.looseMass };
  };
  const ideal = play(0, 2);
  const baseline = play(0, 5);
  assert.notDeepEqual(baseline.snakes.get("a")!.path, ideal.snakes.get("a")!.path);
  assert.deepEqual(play(100, 5), ideal);
});
test("two simultaneous late turns are replayed from the same interval, independent of packet order", () => {
  for (const rev of [true, false]) {
    const w = new World(53, false),
      h = new CollisionHistory(100),
      z = new World(53, false);
    for (const world of [w, z]) {
      place(world, "a", 944, 950);
      place(world, "b", 1056, 950, Math.PI);
      place(world, "c", 720, 730, Math.PI / 2);
    }
    run(w, h, 5);
    for (let i = 1; i <= 6; i++) {
      if (i === 3)
        for (const id of ["a", "b"]) z.snakes.get(id)!.target = Math.PI / 2;
      z.step();
    }
    w.snakes.get("a")!.target = w.snakes.get("b")!.target = Math.PI / 2;
    h.step(w, 6 * dt, move(6, ...(rev ? ["b", "a"] : ["a", "b"])));
    assert.equal(h.stats.accepted, 1);
    assert.deepEqual([...w.snakes.values()], [...z.snakes.values()]);
    assert.equal(w.deaths.length, 0);
  }
});
test("rewind cannot inject a past head-to-body death, kill or loot", () => {
  const w = new World(12, false),
    h = new CollisionHistory(100);
  const a = place(w, "a", 1000, 1000),
    b = place(w, "b", 1060, 1031);
  run(w, h, 5);
  a.target = Math.PI / 2;
  h.step(w, 6 * dt, move(6, "a"));
  assert.equal(h.stats.rejectedContact, 1);
  assert.equal(a.death, 0);
  assert.equal(b.validKills, 0);
  assert.equal(w.food.size, 0);
  run(w, h, 3);
  assert.equal(a.cause, "Hit b");
  assert.equal(b.validKills, 1);
  const prior = outcome(a);
  h.step(w, 10 * dt, move(10, "a", "b"));
  assert.deepEqual(outcome(a), prior);
});
test("rolling back cannot take an untouched pickup or cross a committed pickup", () => {
  const w = new World(311, false),
    h = new CollisionHistory(100),
    a = place(w, "a", 1100, 1100);
  assert.ok(w.addFood({ x: 1124, y: 1131 }, 1, 10));
  run(w, h, 5);
  a.target = Math.PI / 2;
  h.step(w, 6 * dt, move(6, "a"));
  assert.equal(h.stats.rejectedFood, 1);
  assert.equal(w.food.size, 1);
  assert.equal(a.mass, 100);
  const w2 = new World(511, false),
    h2 = new CollisionHistory(100),
    s = place(w2, "self", 1000, 1500);
  assert.ok(w2.addFood({ x: 1060, y: 1500 }, 1, 10));
  run(w2, h2, 5);
  assert.equal(s.mass, 110);
  s.target = 1;
  h2.step(w2, 6 * dt, move(6, "self"));
  assert.equal(h2.stats.accepted, 0);
  assert.equal(w2.food.size, 0);
  assert.equal(s.eaten, 1);
});
test("stale, out-of-order or cross-life history cannot affect a respawn or another round", () => {
  const w = new World(4, false),
    h = new CollisionHistory(100),
    s = place(w, "s", 1000, 1300);
  run(w, h, 6);
  s.target = 2;
  h.step(w, 7 * dt, new Map([["s", { received: -1000, credit: 1000 }]]));
  assert.equal(h.stats.accepted, 0);
  w.eliminate(s, "Retired");
  const fresh = place(w, "s", 3200, 3100);
  fresh.target = -1;
  h.step(w, 8 * dt, move(8, "s"));
  assert.equal(h.size, 1);
  assert.equal(fresh.death, 0);
  const other = new World(54, false);
  place(other, "s", 5600, 2600);
  run(other, h, 1);
  assert.equal(h.size, 1);
  h.step(other, 900, move(2, "s"));
  assert.equal(h.size, 1);
  h.reset();
  assert.equal(h.size, 0);
});
test("server probes need warmup, resist inflation, disable after stalls and expire", () => {
  const l = new LinkBudget();
  for (let t = 0; t < 500; t += 40) assert.equal(l.receive(t).credit, 0);
  l.observe(50, 500);
  l.observe(250, 510);
  l.observe(300, 520);
  assert.equal(l.receive(530).credit, 25);
  assert.equal(l.receive(880).credit, 0);
  l.observe(900, 890);
  for (let now = 920; now <= 1980; now += 40)
    assert.equal(l.receive(now).credit, 0);
  assert.equal(l.receive(4000).credit, 0);
});
test("a distant pickup keeps its owner, original mass and collection tick", () => {
  const w = new World(782, false),
    h = new CollisionHistory(100),
    a = place(w, "a", 800, 1000);
  const b = place(w, "b", 1600, 1050);
  assert.ok(w.addFood({ x: 1660, y: 1050 }, 1, 10));
  run(w, h, 5);
  assert.equal(b.mass, 110);
  a.target = Math.PI / 2;
  h.step(w, 6 * dt, move(6, "a"));
  assert.equal(h.stats.accepted, 1);
  assert.equal(h.stats.maxSteps, 3);
  assert.equal(a.mass, 100);
  assert.equal(b.mass, 110);
  assert.equal(b.eaten, 1);
  assert.equal(b.flash, 5);
  assert.equal(w.food.size, 0);
});
test("repeated inputs cannot keep changing the same historical tick", () => {
  const w = new World(128, false),
    h = new CollisionHistory(100),
    a = place(w, "a", 800, 1000);
  run(w, h, 5);
  a.target = 0.6;
  h.step(w, 6 * dt, move(6, "a"));
  const steps = h.stats.steps;
  a.target = 2;
  h.step(w, 7 * dt, move(7, "a"));
  assert.equal(h.stats.steps - steps, 3);
  a.target = 2;
  h.step(w, 8 * dt, move(8, "a"));
  assert.equal(h.stats.accepted, 2);
});
test("crossing paths at different points along the body never kills either participant", () => {
  const w = new World(18, false),
    h = new CollisionHistory(100);
  const a = place(w, "a", 1040, 980),
    b = place(w, "b", 970, 1050, Math.PI / 2);
  run(w, h, 5);
  a.target = 0.1;
  b.target = 1.7;
  h.step(w, 6 * dt, move(6, "a", "b"));
  assert.equal(h.stats.accepted, 1);
  assert.equal(a.death + b.death, 0);
  assert.equal(a.kills + b.kills, 0);
});

// Exercise the actual per-observer encoder and OnlineMotion's next painted view.
// No timer or socket is needed to control the tick at which a claim is made.
function pickupRoom() {
  const room = new Arena();
  room.world = new World(512, false);
  room.friends = true;
  room.mode = "timed";
  const history = new CollisionHistory(100);
  function join(id: string, x: number, y: number) {
    const motion = new OnlineMotion();
    let last: Frame;
    const client = {
      sessionId: id,
      enqueueRaw() {}, // Ignore unrelated lobby broadcasts.
      send(type: string, frame: Frame) {
        if (type !== "frame") return;
        last = frame;
        motion.ingest(frame, id, frame.entries ?? [], frame.tick * dt);
      },
    } as unknown as Client;
    room.onJoin(client, {}, { ...guestIdentity(id), skin: 0, smooth: true });
    room.clients.push(client);
    const snake = place(room.world, id, x, y);
    return {
      snake, motion, client,
      frame: () => last,
      food: () => motion.paint(last.tick * dt, 0, false)!.food,
    };
  }
  function snapshot(ticks = 1) {
    room.phase = "playing";
    run(room.world, history, ticks);
    room.snapshots();
  }
  return { room, w: room.world, join, snapshot };
}

test("large snake clears multiple pickups on the next snapshot, even across two ticks", () => {
  const { w, join, snapshot } = pickupRoom();
  assert.ok(w.addFood({ x: 1073, y: 1000 }, 0, 1));
  assert.ok(w.addFood({ x: 1081, y: 1000 }, 3, 12, 500));
  const a = join("a", 1000, 1000);
  const b = join("b", 1400, 1160);
  const far = join("c", 4500, 2000);
  a.snake.mass = a.snake.peak = 6000;
  snapshot(4);
  const old = a.frame();
  assert.equal(a.food().length, 8);
  assert.equal(b.food().length, 8);
  assert.equal(far.food().length, 0);
  snapshot(2);
  assert.equal(a.snake.mass, 6013);
  assert.equal(a.snake.eaten, 2);
  assert.equal(b.snake.eaten, 0);
  for (const viewer of [a, b]) {
    assert.deepEqual(viewer.frame().pickups, { add: [], remove: [1, 2] });
    assert.deepEqual(viewer.food(), []);
  }
  assert.equal(far.frame().pickups, undefined);
  a.motion.ingest(old, "a", [], 7 * dt);
  assert.deepEqual(a.food(), []);
  for (let i = 0; i < 4; i++) {
    snapshot();
    assert.equal(a.frame().pickups, undefined);
    assert.deepEqual(a.food(), []);
  }
  assert.equal(a.snake.eaten, 2);
});

test("a contested pickup credits only the nearest player, with stable ID tie-break", () => {
  for (const [y, winner] of [[1016, "a"], [1018, "b"]] as const) {
    const { w, join, snapshot } = pickupRoom();
    assert.ok(w.addFood({ x: 1045, y }, 1, 10));
    const b = join("b", 1000, 1032), a = join("a", 1000, 1000);
    snapshot(3);
    assert.equal(a.food().length, 4);
    snapshot(2);
    for (const s of [a, b]) {
      const won = s.snake.id === winner;
      assert.equal(s.snake.gold, +won);
      assert.equal(s.snake.mass, won ? 110 : 100);
      assert.equal(s.frame().stats?.[0], +won);
      assert.equal(s.frame().ranked, false);
      assert.deepEqual(s.frame().pickups?.remove, [1]);
      assert.deepEqual(s.food(), []);
    }
    snapshot(2);
    assert.equal(a.snake.eaten + b.snake.eaten, 1);
    assert.equal(a.frame().pickups, undefined);
  }
});

test("spectator switch and reconnect replace stale food, even with an empty viewport", () => {
  const { room, w, join, snapshot } = pickupRoom();
  assert.ok(w.addFood({ x: 1400, y: 1000 }, 0, 1));
  assert.ok(w.addFood({ x: 4600, y: 2200 }, 0, 1));
  const viewer = join("viewer", 3000, 3400);
  join("a", 1000, 1000);
  join("b", 4200, 2200);
  viewer.snake.death = 1;
  const member = room.members.get("viewer")!;
  member.watch = "a";
  snapshot(4);
  assert.deepEqual(viewer.food(), [1400, 1000, 0, 1]);
  member.watch = "b";
  snapshot();
  assert.ok(viewer.frame().pickups?.reset);
  assert.deepEqual(viewer.food(), [4600, 2200, 0, 2]);
  member.away = true;
  w.removeFood(w.food.get(2)!);
  snapshot();
  viewer.motion.reset();
  room.onReconnect(viewer.client);
  snapshot();
  assert.deepEqual(viewer.frame().pickups, { reset: true, add: [], remove: [] });
  assert.deepEqual(viewer.food(), []);
  member.watch = "a";
  snapshot();
  assert.deepEqual(viewer.food(), [1400, 1000, 0, 1]);
});

test("new pickups still wait for the normal scan while expired drops disappear immediately", () => {
  const { w, join, snapshot } = pickupRoom();
  assert.ok(w.addFood({ x: 1500, y: 1000 }, 3, 7, 15));
  const a = join("a", 1000, 1000);
  snapshot(13);
  assert.deepEqual(a.food(), [1500, 1000, 3, 7]);
  assert.ok(w.addFood({ x: 1300, y: 1000 }, 0, 1));
  snapshot(2);
  assert.deepEqual(a.frame().pickups, { add: [], remove: [1] });
  assert.deepEqual(a.food(), []);
  snapshot();
  assert.equal(a.frame().pickups, undefined);
  snapshot();
  const added = a.frame().pickups!.add;
  const offset = added.findIndex((id, i) => i % 5 === 0 && id === 2);
  assert.deepEqual(added.slice(offset, offset + 5), [2, 1300, 1000, 0, 2]);
  assert.equal(a.frame().pickups?.remove.length, 0);
  assert.equal(a.snake.eaten, 0);
});
