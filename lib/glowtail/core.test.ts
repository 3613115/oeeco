import test from "node:test";
import assert from "node:assert/strict";
import {
  World,
  HZ,
  W,
  H,
  RULES,
  botsFor,
  names,
  turn,
  speed,
  radius,
  energyPercent,
  fullEnergy,
  delta,
  packPickup,
  lengthOf,
  order,
  result,
  points,
  region,
  sq,
  type Snake,
} from "./core";
import {
  credit,
  blank,
  merge,
  level,
  unlocked,
  awards,
  earned,
  threshold,
} from "./progress";

function place(w: World, id: string, x: number, y: number, a = 0) {
  const s = w.spawn(id, id, 0)!;
  Object.assign(s, { x, y, a, target: a });
  s.path = Array.from({ length: 35 }, (_, i) => ({
    x: x - 5 * i * Math.cos(a),
    y: y - 5 * i * Math.sin(a),
  }));
  w.rebuild();
  return s;
}
test("All five regions share one coordinate system and a permeable center", () => {
  assert.deepEqual(
    [
      [800, 800],
      [5200, 800],
      [800, 3600],
      [5700, 3600],
      [W / 2, H / 2],
    ].map(([x, y]) => region({ x, y })),
    [0, 1, 2, 3, 4],
  );
  const w = new World(1, false),
    s = place(w, "a", W / 2 - 912, H / 2 - 1);
  for (let i = 0; i < 10; i++) w.step();
  assert.equal(s.regions & 16, 16);
  assert.equal(s.death, 0);
});
test("Head-on collisions are simultaneous, independent of insertion order", () => {
  for (const reverse of [true, false]) {
    const w = new World(7, false);
    for (const left of [reverse, !reverse])
      place(w, left ? "a" : "b", left ? 900 : 930, 800, left ? 0 : Math.PI);
    w.step();
    assert.equal(w.deaths.length, 2);
    for (const s of w.deaths) {
      assert.equal(s.cause, "Head to head");
      assert.equal(s.kills, 0);
    }
  }
});
test("Head hits body, valid kill, death mass and natural expiry", () => {
  const w = new World(8, false),
    victim = place(w, "a", 800, 774, Math.PI / 2),
    killer = place(w, "b", 900, 800);
  w.step();
  assert.equal(victim.cause, "Hit b");
  assert.equal(killer.validKills, 1);
  assert.equal(killer.death, 0);
  const drops = [...w.food.values()].filter((f) => f.kind === 3);
  assert.equal(
    drops.reduce((n, f) => n + f.value, 0),
    RULES.starterDrop,
  );
  w.snakes.clear();
  for (let i = 0; i < 33 * HZ; i++) w.step();
  assert.equal(w.counts[3], 0);
});
test("Disconnection does not issue fake kills or activate boost", () => {
  const w = new World(8, false),
    victim = place(w, "a", 800, 774, Math.PI / 2),
    killer = place(w, "b", 900, 800);
  victim.defend = victim.push = true;
  w.step();
  assert.equal(victim.boosts, 0);
  assert.equal(killer.kills, 0);
  assert.ok(victim.death);
});
test("Body crossing, self collision, and following one's own tail are safe", () => {
  const w = new World(3, false);
  const a = place(w, "a", 900, 800),
    b = place(w, "b", 800, 900, Math.PI / 2);
  w.step();
  assert.equal(a.death + b.death, 0);
  a.path[12] = { x: a.x + 4, y: a.y };
  w.step();
  assert.equal(a.death, 0);
  assert.equal(a.kills, 0);
  assert.equal(b.death, 0);
});
test("Outer wall kills immediately, respawn uses fresh mass", () => {
  const w = new World(2, false),
    a = place(w, "a", W - 15, 900);
  a.mass = 335;
  w.step();
  assert.equal(a.cause, "Outer boundary");
  const b = w.spawn("a", "a", 0)!;
  assert.equal(b.mass, RULES.initial);
  assert.equal(b.death, 0);
});
test("Free heading, tight 180 degree turn, full circle, and matching head/body growth", () => {
  const w = new World(17, false);
  const s = place(w, "a", 1250, 1600);
  s.target = Math.PI;
  for (let i = 0; i < 3; i++) w.step();
  assert.ok(Math.abs(delta(s.target, s.a)) < 1e-6);
  assert.ok(Math.hypot(s.x - 1250, s.y - 1600) < radius(100) * 2);
  for (let j = 0; j < 40; j++) {
    s.target = (j / 40) * 2 * Math.PI - Math.PI;
    w.step();
    assert.ok(Math.abs(delta(s.target, s.a)) < 1e-5);
    assert.equal(s.death, 0);
  }
  for (const mass of [100, 400, 1600]) {
    s.mass = mass;
    w.step();
    const sections = [...w.segments.cells.values()].flat();
    assert.ok(sections.length > 10);
    assert.ok(
      sections
        .filter((seg) => seg.i < 0.8 * s.path.length)
        .every((seg) => seg.r === radius(mass)),
    );
    assert.equal(s.death, 0);
  }
  assert.ok(radius(1600) > radius(400) && radius(400) > radius(100));
});
test("Boost has exactly 3s of thrust, 10s recharge and no mass cost or trail", () => {
  const w = new World(16, false),
    s = place(w, "a", 700, 1600);
  w.populate = () => {};
  assert.equal(energyPercent(s), 100);
  assert.equal(speed(100), 1.7 * 151 * 1.02);
  s.push = true;
  for (let i = 0; i < 3 * HZ; i++) {
    const x = s.x;
    w.step();
    assert.ok(Math.abs(s.x - x - (speed(s.mass) * 1.7) / HZ) < 1e-8);
    assert.equal(s.boosts, 1);
  }
  assert.equal(s.mass, 100);
  assert.equal(w.food.size, 0);
  assert.equal(s.energy, 0);
  for (let i = 1; i <= 10 * HZ; i++) {
    const x = s.x;
    w.step();
    assert.equal(s.boost, false);
    assert.ok(Math.abs(s.x - x - speed(s.mass) / HZ) < 1e-8);
    if (i % HZ === 0) assert.equal(energyPercent(s), (i / HZ) * 10);
  }
  assert.equal(s.energy, fullEnergy);
  s.push = false;
  w.step();
  s.push = true;
  w.step();
  assert.equal(s.boosts, 2);
  assert.equal(s.energy, fullEnergy - 10);
});
test("Pulsing Boost uses only remaining energy", () => {
  const w = new World(42, false),
    s = place(w, "a", 1000, 1500);
  w.populate = () => {};
  s.push = true;
  for (let i = 0; i < 60; i++) w.step();
  s.push = false;
  for (let i = 0; i < 10; i++) w.step();
  assert.equal(s.energy, 330);
  s.push = true;
  for (let i = 0; i < 33; i++) w.step();
  assert.equal(s.energy, 0);
  w.step();
  assert.equal(s.boost, false);
  assert.equal(s.mass, 100);
});
test("Death mass, not peak, determines both orb count and individual size", () => {
  function kill(mass: number) {
    const w = new World(8, false),
      s = place(w, "a", W - 13, 900);
    s.mass = mass;
    s.peak = 90000;
    w.step();
    const orbs = [...w.food.values()].filter((f) => f.kind === 3);
    assert.equal(
      w.looseMass,
      orbs.reduce((sum, f) => sum + f.value, 0),
    );
    const packed: number[] = [];
    for (const f of orbs) packPickup(packed, f);
    assert.equal(
      packed.filter((_, i) => i % 4 === 3).reduce((sum, v) => sum + v, 0),
      w.looseMass,
    );
    assert.equal(
      w.looseMass,
      Math.min(3200, 12 + Math.floor(0.7 * (mass - 100))),
    );
    const value = w.looseMass / orbs.length;
    w.step();
    assert.equal(w.counts[3], orbs.length);
    return { count: orbs.length, value };
  }
  const rows = [100, 400, 1600, 10000].map(kill);
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i].count > rows[i - 1].count);
    assert.ok(rows[i].value > rows[i - 1].value);
  }
});
test("Repeating starter deaths cannot create unlimited energy, even after loot collection", () => {
  const w = new World(8, false);
  w.populate = () => {};
  let total = 0;
  for (let i = 0; i < 100; i++) {
    place(w, "a", W - 13, 1000);
    w.step();
    total += w.looseMass;
    for (const f of w.food.values()) w.removeFood(f);
  }
  assert.equal(total, RULES.max * RULES.starterDrop);
  for (let i = 0; i < 10; i++) {
    const s = place(w, "a", W - 13, 1000);
    s.mass = 10000;
    w.step();
  }
  assert.equal(w.looseMass, RULES.maxLooseMass);
  assert.ok(w.counts[3] <= RULES.maxLooseOrbs);
  for (let j = 0; j < 31 * HZ; j++) w.step();
  assert.equal(w.looseMass, 0);
});
test("Two boosted snakes at full speed cannot pass through one another", () => {
  const w = new World(8, false),
    a = place(w, "a", 900, 800),
    b = place(w, "b", 944, 800, Math.PI);
  a.push = b.push = true;
  w.step();
  assert.equal(a.cause, "Head to head");
  assert.equal(b.cause, "Head to head");
  assert.equal(a.death, b.death);
});
test("Food is never planted on bodies. Collection increases length and reduces agility", () => {
  const w = new World(21, false),
    s = place(w, "a", 500, 800);
  assert.equal(w.addFood(s, 0, 1), false);
  assert.ok(w.addFood({ x: s.x + 24, y: s.y }, 2, 16));
  w.step();
  assert.equal(s.crystals, 1);
  assert.equal(s.peak, 116);
  assert.ok(lengthOf(s.mass) > lengthOf(100) && turn(s.mass) < turn(100));
});
test("Rare resource caps and values", () => {
  const w = new World(102);
  assert.ok(
    w.counts[2] > 0 &&
      w.counts[2] <= 56 &&
      w.counts[1] > 0 &&
      w.counts[1] <= 84,
  );
  for (const f of w.food.values())
    assert.ok(f.value >= [1, 6, 12][f.kind] && f.value <= [2, 10, 18][f.kind]);
});
test("24 safe seats, no shield and no 25th seat", () => {
  for (let i = 0; i < 20; i++) {
    const w = new World(i, false);
    for (let j = 0; j < 24; j++) {
      const all = [...w.snakes.values()];
      const s = w.spawn(String(j), "Guest", j % 8)!;
      assert.ok(
        s && s.x >= 400 && s.y >= 400 && s.x <= W - 400 && s.y <= H - 400,
      );
      assert.ok(all.every((v) => v.path.every((p) => sq(s, p) > 260 ** 2)));
    }
    assert.equal(w.spawn("25", "extra", 0), undefined);
  }
});
test("Deterministic shared AI, role mix, human priority and respawn delay", () => {
  assert.deepEqual(
    [0, 1, 4, 5, 14, 16, 24].map(botsFor),
    [12, 12, 12, 11, 2, 0, 0],
  );
  function run() {
    const w = new World(900);
    w.balance(1);
    const mix = [...w.snakes.values()].map((s) => s.ai);
    assert.deepEqual(
      ["Explorer", "Survivor", "Hunter", "Opportunist"].map(
        (k) => mix.filter((a) => a === k).length,
      ),
      [4, 4, 2, 2],
    );
    w.step();
    w.eliminate(w.snakes.get("bot0")!, "test");
    for (let i = 0; i < 60; i++) {
      w.step();
      w.balance(1);
      if (i < 59) assert.ok(w.snakes.get("bot0")!.death);
    }
    assert.equal(w.snakes.get("bot0")!.death, 0);
    w.balance(7);
    assert.equal(w.snakes.size, 9);
    return [...w.snakes.values()].map((s) => [s.x, s.y, s.mass, s.death]);
  }
  assert.deepEqual(run(), run());
});
test("Timed standings and every point bracket", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 8, 9, 12, 13, 16, 17, 24].map(points),
    [100, 75, 60, 50, 35, 35, 25, 25, 15, 15, 5, 5],
  );
  const row = (mass: number, death: number) => ({ mass, death }) as Snake;
  assert.deepEqual(
    [row(70, 0), row(110, 0), row(400, 20), row(90, 42)]
      .sort(order)
      .map((s) => s.mass),
    [110, 70, 90, 400],
  );
});
test("Levels, 24 achievements and eight cosmetic unlocks. Offline imports cannot grant ranked wins", () => {
  assert.equal(names.length, 8);
  assert.equal(awards.length, 24);
  for (let lv = 1; lv <= 20; lv++)
    assert.equal(level({ ...blank(), xp: threshold(lv) }), lv);
  const all = blank();
  for (const [key, n] of awards) all[key] = Math.max(all[key], n);
  Object.assign(all, { xp: 99999, podium: 10, wins: 5 });
  assert.equal(earned(all), 24);
  assert.ok(names.every((_, i) => unlocked(all, i)));
  const imported = merge(blank(), all);
  assert.equal(imported.wins + imported.podium, 0);
  assert.deepEqual(
    names.map((_, i) => unlocked(imported, i)),
    [true, true, true, true, false, false, true, true],
  );
  assert.deepEqual(merge(imported, all), imported);
  const w = new World(2, false),
    s = w.spawn("1", "a", 0)!;
  assert.equal(credit(blank(), result(s, 300 * HZ, true, true, 1)).xp, 5);
  s.ranked = true;
  const p = credit(blank(), result(s, 300 * HZ, true, false, 1, 100));
  assert.equal(p.wins, 1);
  assert.equal(p.podium, 1);
});
