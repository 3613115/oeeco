import assert from "node:assert/strict";
import { before, test } from "node:test";
import { courses, pars } from "./courses";
import { canPlay, decode, empty, finish, medal, result } from "./progress";
import { impactGroup } from "./audio";
import { coursePoint, pointerPull, pullRoom } from "./input";
import { readFileSync } from "node:fs";
import {
  expertRounds,
  alternateRounds,
  pull,
  type Stroke,
} from "./expert-rounds";
import {
  deckCenter,
  shutterState,
  passage,
  windFactor,
  bladeAngle,
} from "./geometry";
import { play } from "./routes";
import {
  initPhysics,
  MAX,
  PULL,
  powerOf,
  dispose,
  type Point,
  boundary,
  DT,
  fresh,
  hit,
  limit,
  predict,
  R,
  stable,
  step,
  type Course,
  type Round,
} from "./physics";

before(async () => {
  await initPhysics();
});
test("36 distinct holes, par and stable tees", () => {
  assert.equal(courses.length, 36);
  assert.equal(new Set(courses.map((h) => JSON.stringify(h.lanes))).size, 36);
  assert.deepEqual(
    pars.map((_, i) =>
      courses.slice(i * 6, i * 6 + 6).reduce((s, h) => s + h.par, 0),
    ),
    [16, 18, 20, 24, 24, 24],
  );
  for (const h of courses) {
    assert.ok(stable(h, ...h.tee, false), h.name);
    assert.ok(stable(h, ...h.cup, true), h.name);
  }
});
for (const [i, h] of courses.slice(0, 18).entries())
  test(h.name + " accepts a route of legal drags", () => {
    const s = fresh(h),
      drags = play(i, s);
    assert.equal(s.mode, "sunk");
    assert.ok(s.strokes <= limit(h));
    assert.ok(s.strokes <= h.par, h.name + " must have an at-par solution");
    assert.equal(drags.length + s.penalties, s.strokes);
    if (h.eclipse) assert.ok(s.open);
    if (h.portals) assert.ok(s.ported);
    const copy = fresh(h);
    for (const [dx, dy] of drags) {
      const trial = predict(h, copy, dx, dy);
      assert.ok(hit(copy, dx, dy));
      while (copy.mode === "rolling") step(h, copy);
      assert.deepEqual(copy, trial.end);
    }
    assert.deepEqual(copy, s);
  });
test("fixed steps across random powers, timings, edge lies and both shot directions", () => {
  let seed = 169;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const effects = new Set<string>();
  for (const h of courses) {
    let s = fresh(h);
    for (let j = 0; j < 180; j++) {
      if (s.mode !== "ready" || j % 4 === 0) s = fresh(h);
      const wait = random() * 5;
      if (s.ride) {
        for (let n = 0; n < Math.round(wait / DT); n++) step(h, s);
      } else s.time += wait;
      const a = random() * 2 * Math.PI,
        d = j % 2 ? 108 : 5 + random() * 99;
      assert.ok(hit(s, d * Math.cos(a), d * Math.sin(a)));
      let ticks = 0;
      while (s.mode === "rolling") {
        step(h, s);
        ticks++;
        assert.ok(ticks < 9.1 / DT);
        assert.ok(Number.isFinite(s.x + s.y + s.vx + s.vy));
        assert.ok(
          boundary(h, s.x, s.y).depth >= R - 0.002,
          h.name +
            " crosses an edge " +
            JSON.stringify({
              x: s.x,
              y: s.y,
              d: boundary(h, s.x, s.y).depth,
              shot: j,
            }),
        );
        effects.add(s.surface);
        if (s.effect) effects.add(s.effect);
      }
      if (s.mode !== "sunk")
        assert.ok(
          s.ride || stable(h, s.x, s.y, s.open),
          h.name + " invalid lie",
        );
    }
  }
  for (const e of [
    "gear",
    "warp",
    "switch",
    "cap",
    "sand",
    "dust",
    "wind",
    "slope",
    "bridge",
    "splash",
    "rail",
    "stone",
  ])
    assert.ok(effects.has(e), e);
});
function drag(h: Course, s: Round, dx: number, dy: number) {
  assert.ok(hit(s, dx, dy));
  assert.equal(hit(s, dx, dy), false);
  while (s.mode === "rolling") step(h, s);
}
test("water charges the putt plus one, returns to previous lie, then allows retry", () => {
  const h = courses[4],
    s = fresh(h);
  for (let i = 1; i <= 4; i++) {
    drag(h, s, 28, 65);
    assert.equal(s.penalties, i);
    assert.equal(s.strokes, i * 2);
    assert.deepEqual([s.x, s.y], h.tee);
  }
  assert.equal(s.mode, "failed");
  assert.equal(hit(s, 0, -70), false);
  assert.equal(fresh(h).strokes, 0);
});
test("cancel a tap, refuse invalid values, fail at limit and reset", () => {
  const h = courses[0],
    s = fresh(h);
  assert.equal(hit(s, 1, 0), false);
  assert.equal(hit(s, NaN, 0), false);
  for (let i = 0; i < 6; i++) drag(h, s, 0, 9);
  assert.equal(s.mode, "failed");
  assert.equal(fresh(h).mode, "ready");
});
test("par labels, medal boundaries, best retention and achievement", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((v) => result(v, 4)),
    ["Hole-in-One", "Eagle", "Birdie", "Par", "Bogey"],
  );
  for (let i = 0; i < 6; i++) {
    const v = empty();
    assert.equal(medal(v, i), "");
    v.best = courses.map((h) => h.par);
    for (const n of [-1, 0, 1, 3, 4]) {
      v.best[i * 6] = courses[i * 6].par + n;
      assert.equal(medal(v, i), n <= 0 ? "Gold" : n <= 3 ? "Silver" : "Bronze");
    }
  }
  let s = empty();
  for (let i = 0; i < 18; i++)
    s = finish(s, i, {
      ...fresh(courses[i]),
      mode: "sunk",
      x: courses[i].cup[0],
      y: courses[i].cup[1],
      strokes: 1,
    });
  assert.equal(s.earned[7], true);
  assert.equal(
    finish(s, 0, {
      ...fresh(courses[0]),
      mode: "sunk",
      x: courses[0].cup[0],
      y: courses[0].cup[1],
      strokes: 5,
    }).best[0],
    1,
  );
});
test("versioned checkpoint validates bounds and retains intact results", () => {
  const h = courses[1],
    s = fresh(h);
  drag(h, s, 0, 40);
  const save = { ...empty(), active: { i: 1, lie: s } };
  save.best[0] = 1;
  assert.equal(decode(JSON.stringify(save))?.active?.lie.y, s.y);
  save.active.lie.y = 12345;
  const recovered = decode(JSON.stringify(save));
  assert.equal(recovered?.best[0], 1);
  assert.equal(recovered?.active, undefined);
  assert.equal(decode("{bad"), null);
  assert.equal(decode('{"version":2}'), null);
});

const straight: Course = {
  ...courses[0],
  tee: [70, 160],
  cup: [50, 55],
  lanes: [
    {
      r: 140,
      path: [
        [60, 160],
        [820, 160],
      ],
    },
  ],
};
const field = (
  kind: "sand" | "slope" | "wind" | "dust",
  ax = 0,
  ay = 0,
): Course => ({
  ...straight,
  patches: [{ kind, x: -200, y: 0, w: 1200, h: 320, ax, ay }],
});
function shot(course: Course, power = 0.5) {
  return predict(course, fresh(course), -power * PULL, 0).end;
}
test("WASM singleton reports the pinned Rapier 2D version", async () => {
  assert.equal(await initPhysics(), "0.21.0");
  assert.equal(initPhysics(), initPhysics());
});
test("pulls are opposite the launch with a dead zone and a hard cap", () => {
  for (const [x, y] of [
    [0, 92],
    [0, -33],
    [80, 0],
    [-20, 0],
    [210, -404],
  ]) {
    const s = fresh(straight);
    assert.ok(hit(s, x, y));
    assert.ok(Math.abs(x * s.vy - y * s.vx) < 1e-8);
    assert.ok(x * s.vx + y * s.vy < 0);
    assert.ok(Math.hypot(s.vx, s.vy) <= MAX + 1e-8);
    assert.equal(s.power, Math.min(1, Math.hypot(x, y) / PULL));
  }
  assert.equal(powerOf(2, -4), 0);
  assert.equal(powerOf(Infinity, 1), 0);
  assert.deepEqual(shot(straight), shot(straight, 0.5));
  assert.deepEqual(shot(straight, 1), shot(straight, 3));
});
test("letterbox conversion, near-edge power, off-center tap and cancellation", () => {
  for (const [width, height] of [
    [1280, 620],
    [390, 456],
    [320, 350],
    [620, 320],
  ]) {
    const rect = { width, height, left: 0, top: 16 },
      scale = Math.min(width, height) / 440;
    const x = width / 2 + (36 - 220) * scale,
      y = 16 + height / 2;
    const ball: Point = [36, 220],
      start: Point = [45, 220],
      screen: Point = [width, height + 32];
    const pt = coursePoint(rect, x, y);
    assert.ok(Math.abs(pt[0] - 36) < 1e-9 && pt[1] === 220);
    assert.deepEqual(pointerPull(rect, screen, ball, start, start), [0, 0]);
    assert.deepEqual(pointerPull(rect, screen, ball, start, pt), [0, 0]);
    const d = pullRoom(rect, screen, ball, -1, 0);
    assert.ok(x - scale * d >= 8.99);
    const pull = pointerPull(rect, screen, ball, start, [36 - d, 220]);
    assert.ok(Math.abs(pull[0] + PULL) < 1e-6 && pull[1] === 0);
  }
});
test("green calibration, monotonic rolling loss and clean sleep", () => {
  for (const [power, expected] of [
    [0.1, 5.8],
    [0.25, 36.9],
    [0.5, 149.4],
    [0.75, 339.1],
    [1, 607],
  ]) {
    const s = fresh(straight);
    hit(s, -PULL * power, 0);
    while (s.mode === "rolling") {
      const v = s.vx;
      step(straight, s);
      assert.ok(s.vx >= 0 && s.vx < v);
    }
    assert.ok(Math.abs(s.travel - expected) < 1);
    assert.equal(s.spin, 0);
    const x = s.x;
    for (let j = 0; j < 240; j++) step(straight, s);
    assert.equal(s.x, x);
    assert.ok(s.elapsed < 2.65);
  }
});
test("sand, rough, green and moon dust have distinct runouts", () => {
  const sand = shot(field("sand")),
    rough = shot({ ...straight, tee: [70, 32] }),
    green = shot(straight),
    dust = shot(field("dust"));
  assert.equal(rough.surface, "rough");
  assert.ok(
    sand.travel < rough.travel * 0.6 &&
      rough.travel < green.travel * 0.7 &&
      dust.travel > green.travel * 2.5,
  );
});
test("slope reverses its effect uphill and wind bends a line", () => {
  const up = shot(field("slope", -100)),
    down = shot(field("slope", 100));
  assert.ok(up.travel < 100 && down.travel > 500);
  assert.ok(shot(field("wind", 0, 70)).y > 190);
  const h = field("slope", 146),
    s = fresh(h);
  hit(s, -30, 0);
  const v = s.vx;
  step(h, s);
  assert.ok(s.vx > v);
  dispose(s);
});
test("dimple orientation follows distance over radius, stays fixed after rest", () => {
  const s = shot(straight, 0.25);
  const [x, y, z, w] = s.orientation;
  assert.ok(Math.abs(y - Math.sin(s.travel / (2 * R))) < 1e-4);
  assert.ok(Math.abs(Math.hypot(x, y, z, w) - 1) < 1e-5);
  const q = s.orientation.slice();
  step(straight, s);
  assert.deepEqual(s.orientation, q);
});
function firstContact(
  kind: "rail" | "stone" | "cap" | "gear" | "mill" | "gate",
) {
  const h: Course = {
    ...straight,
    posts:
      kind === "rail" || kind === "gate"
        ? []
        : [{ kind, x: 174, y: 160, r: 22, rate: 1.5 }],
    gates: kind === "gate" ? [{ x: 210, y: 160, span: 53, rate: 2 }] : [],
  };
  const s = fresh(h);
  hit(s, kind === "rail" ? 64 : -46, 0);
  while (s.mode === "rolling") {
    const before = s.vx,
      old = s.event;
    step(h, s);
    if (old !== s.event) {
      dispose(s);
      return { s, before };
    }
  }
  throw Error("missed contact with " + kind);
}
test("Rapier dissipates more energy on stone than the rail and boosts a spring", () => {
  const a = firstContact("rail"),
    b = firstContact("stone"),
    c = firstContact("cap");
  assert.ok(a.s.banked && a.s.vx > 0 && a.s.vx < Math.abs(a.before));
  assert.ok(
    b.s.vx < 0 && Math.abs(b.s.vx / b.before) < Math.abs(a.s.vx / a.before),
  );
  assert.ok(c.s.vx < -260 && c.s.vx >= -273);
});
test("rotating teeth and blades impart lateral velocity, moving bars transfer momentum", () => {
  for (const kind of ["mill", "gear"] as const) {
    const { s } = firstContact(kind);
    assert.equal(s.effect, "gear");
    assert.ok(Math.abs(s.vy) > 10 && Math.abs(s.spin) > 1);
  }
  const { s, before } = firstContact("gate");
  assert.ok(s.vx < -before);
});
test("prediction is isolated, repeatable and matches a frozen mechanism phase", () => {
  for (const i of [4, 7, 9, 11, 12, 14, 15, 17]) {
    const h = courses[i],
      s = fresh(h);
    s.time = 1.675;
    const original = structuredClone(s);
    const a = predict(h, s, -22, 71);
    assert.deepEqual(predict(h, s, -22, 71), a);
    assert.deepEqual(s, original);
    drag(h, s, -22, 71);
    assert.deepEqual(s, a.end);
  }
});
test("recorded impact bands and all eight independent takes plus cup contain transients", () => {
  assert.deepEqual(
    [0, 0.299, 0.3, 0.55, 0.56, 0.79, 0.8, 1].map(impactGroup),
    [0, 0, 1, 1, 2, 2, 3, 3],
  );
  const wav = readFileSync("public/assets/thimble-greens/putts.wav");
  const start = wav.indexOf("data") + 8;
  assert.equal(wav.readUInt32LE(24), 32000);
  const unique = new Set<string>();
  for (let j = 0; j < 9; j++) {
    const take = wav.subarray(start + 12800 * j, start + 12800 * (j + 1));
    let peak = 0;
    for (let i = 0; i < take.length; i += 2)
      peak = Math.max(peak, Math.abs(take.readInt16LE(i)));
    assert.ok(peak > 10000 && peak < 32000);
    unique.add(take.toString("base64"));
  }
  assert.equal(unique.size, 9);
});
test("a pre-Rapier v1 save keeps the settled lie, progress, awards and preferences", () => {
  const old = {
    ...empty(),
    next: 17,
    music: false,
    sound: false,
    active: {
      i: 17,
      lie: {
        mode: "ready",
        x: 70,
        y: 239,
        angle: 2.176,
        strokes: 2,
        penalties: 0,
        open: true,
        ported: false,
        banked: true,
        time: 5.65,
      },
    },
  };
  old.earned[0] = true;
  old.best[0] = 2;
  const save = decode(JSON.stringify(old))!;
  assert.equal(save.active?.lie.open, true);
  assert.equal(save.active?.lie.banked, true);
  assert.equal(save.active?.lie.time, 5.65);
  assert.deepEqual([save.active?.lie.x, save.active?.lie.y], [70, 239]);
  assert.deepEqual(save.active?.lie.orientation, [0, 0, 0, 1]);
  assert.deepEqual(save.earned, old.earned);
  assert.deepEqual(save.best, old.best);
  assert.equal(save.music || save.sound, false);
  const s = save.active!.lie;
  drag(courses[17], s, 0, 14);
  assert.equal(s.strokes, 3);
});

function replay(i: number, shots: Stroke[], stopAfter = shots.length) {
  const s = fresh(courses[i]),
    h = courses[i];
  for (const shot of shots.slice(0, stopAfter)) {
    while (s.mode === "ready" && s.time < shot[2] - DT / 2) step(h, s);
    drag(h, s, ...pull(shot));
  }
  return s;
}
for (const [j, shots] of expertRounds.entries()) {
  const i = j + 18,
    h = courses[i];
  test(i + 1 + " " + h.name + " finishes unassisted at or below par", () => {
    assert.ok(h.expert);
    assert.throws(() => predict(h, fresh(h), 0, 72), /no trajectory/);
    const s = replay(i, shots);
    assert.equal(s.mode, "sunk", JSON.stringify(s));
    assert.ok(s.strokes <= h.par);
    assert.equal(s.penalties, 0);
    assert.deepEqual(replay(i, shots), s);
    if (h.banks) assert.ok(s.open);
  });
}
for (const [id, shots] of Object.entries(alternateRounds))
  test("Alternate route " + id, () => {
    const s = replay(+id - 1, shots);
    assert.equal(s.mode, "sunk", JSON.stringify(s));
  });

function legacy18() {
  // Real results captured by the previous Adventure-only build.
  return {
    version: 1,
    best: [1, 2, 2, 1, 1, 3, 1, 3, 2, 3, 2, 3, 3, 1, 1, 2, 4, 4],
    earned: Array(8).fill(true),
    next: 0,
    sound: false,
    music: true,
  };
}
test("v1 eighteen-slot saves extend without losing the eight awards or medals", () => {
  const old = legacy18(),
    data = decode(JSON.stringify(old))!;
  assert.deepEqual(data.best.slice(0, 18), old.best);
  assert.deepEqual(data.best.slice(18), Array(18).fill(0));
  assert.deepEqual(data.earned.slice(0, 8), old.earned);
  assert.equal(data.earned.slice(8).some(Boolean), false);
  assert.equal(data.next, 18);
  assert.ok(data.expertUnlocked && canPlay(data, 35));
  assert.equal(data.sound, false);
  for (let i = 0; i < 3; i++) assert.equal(medal(data, i), "Gold");
  assert.equal(medal(data, 3), "");
  const partial = legacy18();
  partial.best[17] = 0;
  const active = {
    i: 17,
    lie: { ...fresh(courses[17]), strokes: 2, open: true },
  };
  const migrated = decode(
    JSON.stringify({ ...partial, active, next: 17, expertUnlocked: true }),
  )!;
  assert.equal(migrated.active?.lie.strokes, 2);
  assert.equal(migrated.next, 17);
  assert.ok(!migrated.expertUnlocked && !canPlay(migrated, 18));
});
test("bronze Adventure completion unlocks Expert without a gold requirement", () => {
  const old = legacy18();
  old.best = courses.slice(0, 18).map((h) => h.par + 1);
  old.earned[7] = false;
  const state = decode(JSON.stringify(old))!;
  assert.ok(state.expertUnlocked);
  assert.ok(canPlay(state, 18));
  for (let w = 0; w < 3; w++) assert.equal(medal(state, w), "Bronze");
  assert.equal(state.earned[7], false);
});
test("invalid unlocks, score-only Expert data and unfinished attempts cannot grant achievements", () => {
  const state = empty();
  assert.equal(finish(state, 18, replay(18, expertRounds[0])), state);
  assert.equal(finish(state, 0, fresh(courses[0])), state);
  const forged = {
    ...state,
    expertUnlocked: true,
    earned: Array(12).fill(true),
    best: Array(36).fill(1),
  };
  const clean = decode(JSON.stringify(forged))!;
  assert.ok(!clean.earned.slice(8).some(Boolean));
  assert.ok(!clean.best.slice(18).some(Boolean));
  forged.best[5] = 0;
  const locked = decode(
    JSON.stringify({
      ...forged,
      next: 28,
      active: { i: 28, lie: fresh(courses[28]) },
    }),
  )!;
  assert.ok(!locked.expertUnlocked && !locked.active && locked.next === 5);
});
test("legitimate Expert completions persist, incomplete records do not grant a championship", () => {
  let save = decode(JSON.stringify(legacy18()))!;
  for (let i = 18; i < 36; i++) {
    const s = replay(i, expertRounds[i - 18]);
    save = finish(save, i, s);
    save = decode(JSON.stringify(save))!;
    assert.equal(save.earned.slice(8).some(Boolean), i === 35);
  }
  assert.ok(save.earned.every(Boolean));
  assert.equal(save.next, 0);
  const copy = structuredClone(save);
  const replayed = finish(save, 18, {
    ...replay(18, expertRounds[0]),
    strokes: 6,
  });
  assert.deepEqual(replayed.best, copy.best);
  copy.expertRounds[17] = null;
  const bad = decode(JSON.stringify(copy))!;
  assert.equal(bad.best[35], 0);
  assert.ok(!bad.earned.slice(8).some(Boolean));
  assert.equal(bad.best[34], save.best[34]);
});
test("lift and orbit carry a resting ball and survive a checkpoint and a water miss", () => {
  for (const [i, n] of [
    [25, 2],
    [32, 1],
  ]) {
    const s = replay(i, expertRounds[i - 18], n),
      h = courses[i];
    assert.ok(s.ride);
    const ride = s.ride,
      deck = h.decks![ride.index],
      x = s.x,
      y = s.y;
    for (let j = 0; j < 120; j++) step(h, s);
    assert.ok(Math.hypot(x - s.x, y - s.y) > 20);
    const saved = decode(
      JSON.stringify({ ...legacy18(), active: { i, lie: s } }),
    )!.active!.lie;
    assert.deepEqual(saved.ride, ride);
    drag(h, saved, -80, 0);
    assert.equal(saved.penalties, 1);
    assert.deepEqual(saved.ride, ride);
    const [cx, cy] = deckCenter(deck, saved.time);
    assert.equal(saved.x, cx + ride.offset[0]);
    assert.equal(saved.y, cy + ride.offset[1]);
  }
});
test("opposed gates, wind and pendulum repeat in phase. Eclipse has a closing warning", () => {
  const p = courses[24].posts[0],
    rate = p.rate!;
  assert.ok(
    Math.abs(bladeAngle(p, 0.8) - bladeAngle(p, 0.8 + (2 * Math.PI) / rate)) <
      1e-6,
  );
  const gates = courses[28].gates;
  assert.equal(gates[1].phase, Math.PI);
  for (const p of courses[31].patches) {
    assert.equal(windFactor(p, 0), 1);
    assert.ok(windFactor(p, Math.PI / p.cycle!) < -0.99);
  }
  const h = courses[34],
    g = h.shutter!;
  assert.ok(shutterState(g, 0).warn);
  assert.ok(
    passage(h, 0, false) && !passage(h, 0.3, false) && passage(h, 2.5, false),
  );
});
test("the two distinct brass rails must be struck in one putt", () => {
  const h = courses[27],
    s = fresh(h);
  drag(h, s, 0, 70);
  assert.ok(!s.open && !passage(h, s.time, s.open) && s.y > 132);
  const good = replay(27, expertRounds[9], 1);
  assert.ok(good.sides === 3 && good.open && passage(h, good.time, good.open));
  const data = decode(JSON.stringify(legacy18()))!;
  data.earned[5] = false;
  assert.equal(finish(data, 27, replay(27, expertRounds[9])).earned[5], false);
  const crown = courses[35];
  assert.ok(!passage(crown, 0, false) && passage(crown, 0, true));
});
test("Expert medals and achievements distinguish a finished tour from a gold tour", () => {
  let data = decode(JSON.stringify(legacy18()))!;
  for (let i = 18; i < 36; i++) {
    const s = replay(i, expertRounds[i - 18]);
    if (i === 18) s.strokes += 2;
    data = finish(data, i, s);
  }
  assert.equal(medal(data, 3), "Silver");
  assert.deepEqual(data.earned.slice(8), [true, true, false, true]);
  const improved = finish(data, 18, replay(18, expertRounds[0]));
  assert.ok(decode(JSON.stringify(improved))!.earned.every(Boolean));
  for (const field of ["assisted", "id", "score"] as const) {
    const bad = structuredClone(improved);
    Object.assign(bad.expertRounds[3]!, {
      [field]: field === "assisted" ? true : 99,
    });
    const clean = decode(JSON.stringify(bad))!;
    assert.equal(clean.best[21], 0);
    assert.ok(!clean.earned.slice(8).some(Boolean));
  }
});
test("Master spring caps use distinct strength and direction and respond to contact", () => {
  const caps = courses[20].posts.filter((p) => p.kind === "cap");
  assert.equal(new Set(caps.map((p) => p.impulse)).size, 2);
  const glass = courses[33].posts;
  assert.equal(new Set(glass.map((p) => JSON.stringify(p.bias))).size, 3);

  const v = caps.map((cap) => {
    const h = { ...straight, posts: [{ ...cap, x: 174, y: 160, r: 22 }] },
      s = fresh(h);
    hit(s, -46, 0);
    while (s.mode === "rolling" && s.effect !== "cap") step(h, s);
    dispose(s);
    return Math.abs(s.vx);
  });
  assert.ok(v[1] > v[0] + 100);
});
test("36 holes have independent score limits and the expected campaign totals", () => {
  const total = (a: Course[]) => a.reduce((n, h) => n + h.par, 0);
  assert.equal(total(courses.slice(0, 18)), 54);
  assert.equal(total(courses.slice(18)), 72);
  assert.equal(total(courses), 126);
  for (const h of courses.slice(18)) {
    const s = fresh(h);
    for (let j = 0; j < limit(h); j++) drag(h, s, 0, 6);
    assert.equal(s.mode, "failed");
    assert.equal(fresh(h).strokes, 0);
  }
});
