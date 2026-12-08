import assert from "node:assert/strict";
import { test } from "node:test";
import { crossingPlatform } from "./collision";
import { GameInput } from "./input";
import { levels, type Level } from "./levels";
import { advanceClock, createGame, hasPerfectLanding, simulate, type Controls, type Cue } from "./physics";
import { chapterProgress, decodeProgress, emptyProgress, formatTime, isUnlocked, medals, recordResult, speedTarget } from "./progress";
import routes from "./qa-routes.json";
import { windAt } from "./wind";

const idle: Controls = { axis: 0, held: false, pressed: false };
const right: Controls = { ...idle, axis: 1 };
const level = levels[0];
const run = (game: ReturnType<typeof createGame>, count: number, input: Controls, map = level, cues: Cue[] = []) => {
  for (let i = 0; i < count; i++) simulate(game, map, { ...input, pressed: i === 0 && input.pressed }, (event) => cues.push(event));
};

test("ground movement accelerates, brakes, reverses and caps speed", () => {
  const game = createGame(level);
  run(game, 1, right);
  assert.ok(game.player.vx > 0 && game.player.vx < 60);
  run(game, 40, right);
  assert.ok(game.player.vx > 300 && game.player.vx <= 306);
  run(game, 1, { ...idle, axis: -1 });
  assert.ok(game.player.vx > 0);
  run(game, 27, { ...idle, axis: -1 });
  assert.ok(game.player.vx < -280);
  run(game, 25, idle);
  assert.ok(Math.abs(game.player.vx) < 1);
});

test("jump launches once and early release cuts its height", () => {
  const short = createGame(level);
  const high = createGame(level);
  const cues: Cue[] = [];
  const launch = { ...idle, pressed: true, held: true };
  run(short, 1, launch, level, cues);
  run(high, 1, launch);
  assert.ok(short.player.vy < -480 && !short.player.ground);
  run(short, 13, idle, level, cues);
  run(high, 13, { ...idle, held: true });
  assert.ok(high.player.y < short.player.y - 40);
  run(short, 75, idle, level, cues);
  assert.deepEqual(cues, ["jump", "land"]);
  assert.equal(short.player.y, level.spawn.y);
});

test("glider deploys at the apex, slows the fall and closes when released", () => {
  const game = createGame(level);
  const cues: Cue[] = [];
  run(game, 44, { ...right, pressed: true, held: true }, level, cues);
  assert.ok(cues.includes("glide") && game.player.gliding && game.player.vy > 0 && game.player.vy <= 92);
  const before = game.player.vy;
  run(game, 1, right);
  assert.ok(!game.player.gliding && game.player.vy - before > 20);
  const open = createGame(level);
  const closed = createGame(level);
  run(open, 26, { ...idle, pressed: true, held: true });
  run(closed, 26, { ...idle, pressed: true, held: true });
  const openVy = open.player.vy;
  run(open, 1, { ...idle, held: true });
  run(closed, 1, idle);
  assert.ok(open.player.vy - openVy < 6 && closed.player.vy > open.player.vy + 17);
});

test("currents and gusts point with the flow and fade at their edges", () => {
  const [current, lift, , gust] = levels[4].winds;
  const center = (zone: typeof current, time = 0) => windAt([zone], zone.x + zone.width / 2, zone.y + zone.height / 2, time);
  assert.ok(center(current).x < 0 && center(lift).y < 0 && center(gust).x > 0);
  assert.ok(center(gust, 0.5).x > center(gust, 1.5).x);
  assert.deepEqual(windAt([lift], lift.x, lift.y + 90, 0), { x: 0, y: 0 });
  assert.ok(Math.abs(windAt([lift], lift.x + 8, lift.y + 90, 0).y) < Math.abs(center(lift).y) * 0.1);

  const windy: Level = { ...level, winds: [{ ...lift, x: 0, y: 0, height: 550, width: 600 }] };
  const a = createGame(windy);
  const b = createGame(level);
  run(a, 46, { ...idle, pressed: true, held: true }, windy);
  run(b, 46, { ...idle, pressed: true, held: true });
  assert.ok(a.player.y < b.player.y - 20 && a.player.vy < 0);
  run(a, 320, { ...idle, held: true }, windy);
  assert.ok(a.player.y >= -56);
});

test("swept collision uses the position at impact and cannot tunnel through a top", () => {
  const first = level.islands[0];
  const upper = { ...first, y: 300 };
  assert.equal(crossingPlatform([first, upper], { x: 94, y: 200 }, { x: 300, y: 700 }), upper);
  assert.equal(crossingPlatform([first], { x: -10, y: 500 }, { x: 100, y: 510 }), undefined);
  assert.equal(crossingPlatform([first], { x: 200, y: 600 }, { x: 200, y: 350 }), undefined);
});

test("world edges stop horizontal movement and checkpoint recovery keeps collected tokens", () => {
  const start = { ...level, islands: [{ ...level.islands[0], x: 0 }], spawn: { x: 100, y: 502 } };
  const atWall = createGame(start);
  run(atWall, 130, { ...idle, axis: -1 }, start);
  assert.equal(atWall.player.x, 13);
  assert.equal(atWall.player.vx, 0);

  const map: Level = { ...start, spawn: { x: 38, y: 502 }, islands: [{ ...start.islands[0], width: 300 }],
    tokens: [{ x: 90, y: 479 }], checkpoint: { x: 201, y: 502 } };
  const game = createGame(map);
  const cues: Cue[] = [];
  run(game, 118, right, map, cues);
  assert.equal(game.checkpoint, true);
  assert.deepEqual([...game.tokens], [0]);
  assert.ok(cues.includes("fall"));
  assert.equal(game.checkpointRecovered, true);
  run(game, 20, idle, map, cues);
  assert.equal(game.player.y, 502);
  assert.equal(cues.filter((cue) => cue === "checkpoint").length, 1);
});

test("goal is optional-token independent and requires a grounded approach", () => {
  const map = { ...level, goal: { x: 270, y: 502 } };
  const game = createGame(map);
  run(game, 80, right, map);
  assert.ok(game.complete);
  assert.equal(game.tokens.size, 0);
  const time = game.ticks;
  run(game, 20, right, map);
  assert.equal(game.ticks, time);
});

test("opposing inputs return to the still-held direction when the newer one is released", () => {
  const input = new GameInput();
  input.press("touch-1", "right");
  input.press("touch-2", "left");
  input.press("touch-3", "jump");
  assert.deepEqual(input.sample(), { axis: -1, held: true, pressed: true });
  input.release("touch-2");
  assert.deepEqual(input.sample(), { axis: 1, held: true, pressed: false });
  input.clear();
  assert.deepEqual(input.sample(), idle);
});

test("best time and most tokens persist independently of the latest result", () => {
  let state = recordResult(emptyProgress, 0, { ticks: 600, tokens: 1, perfect: true });
  state = recordResult(state, 0, { ticks: 1526, tokens: 3, perfect: false });
  assert.deepEqual(state.records[level.id], { latest: { ticks: 1526, tokens: 3, perfect: false }, best: 600, mostTokens: 3, perfect: true, speed: true });
  assert.equal(state.active, 1);
  assert.equal(formatTime(626, true), "0:10.43");
});

test("zero-token completions unlock every level and chapter in order", () => {
  let progress = emptyProgress;
  for (const [i, map] of levels.entries()) {
    assert.equal(isUnlocked(progress, i), true);
    assert.equal(isUnlocked(progress, i + 1), false);
    progress = recordResult(progress, i, { ticks: speedTarget(i) + 1, tokens: 0, perfect: false });
    assert.deepEqual(medals(progress.records[map.id]), { speed: false, tokens: false, perfect: false });
  }
  assert.deepEqual([0, 1, 2].map((chapter) => chapterProgress(progress, chapter).completed), [4, 4, 4]);
});

test("a speed medal includes the target tick and persists after a slower finish", () => {
  const ticks = speedTarget(0);
  const progress = recordResult(emptyProgress, 0, { ticks, tokens: 0, perfect: false });
  assert.ok(progress.records[level.id].speed);
  assert.equal(recordResult(progress, 0, { ticks: ticks + 1, tokens: 0, perfect: false }).records[level.id].speed, true);
});

test("Phase 1 migration maps both records by ID and preserves only supported mastery", () => {
  const legacy = JSON.stringify({ active: 1, sound: false, records: {
    'sunrise-isles': { latest: { ticks: 1210, tokens: 2 }, best: 1004, mostTokens: 3 },
    cloudbreak: { latest: { ticks: 1800, tokens: 1 }, best: 1744, mostTokens: 2 },
  } });
  const { progress, migrated } = decodeProgress(null, legacy);
  assert.equal(migrated, true);
  assert.equal(progress.active, 4);
  assert.equal(progress.sound, false);
  assert.equal(isUnlocked(progress, 4), true);
  assert.equal(isUnlocked(progress, 5), true);
  assert.equal(isUnlocked(progress, 2), false);
  assert.equal(progress.records.cloudbreak.best, 1744);
  assert.equal(progress.records.cloudbreak.mostTokens, 2);
  assert.deepEqual(medals(progress.records[level.id]), { speed: false, tokens: true, perfect: false });
  assert.deepEqual(decodeProgress(JSON.stringify(progress), legacy), { progress, migrated: false });
});

test("a migrated Phase 1 selection alone preserves access without granting a completion", () => {
  const { progress } = decodeProgress("{ malformed", JSON.stringify({ active: 1, records: {} }));
  assert.equal(progress.active, 4);
  assert.equal(isUnlocked(progress, 4), true);
  assert.equal(isUnlocked(progress, 5), false);
  assert.deepEqual(chapterProgress(progress, 1), { unlocked: true, completed: 0, tokens: 0 });
  const current = recordResult(emptyProgress, 0, { ticks: 1000, tokens: 3, perfect: true });
  assert.deepEqual(decodeProgress(JSON.stringify(current), JSON.stringify({ active: 1 })), { progress: current, migrated: false });
});

test("perfect landing requires a controlled touchdown in the strip and no checkpoint recovery", () => {
  const map = { ...level, goal: { x: 420, y: level.spawn.y }, landing: { start: 145, end: 350 } };
  const soft = createGame(map);
  Object.assign(soft.player, { x: 245, y: map.spawn.y - 20, ground: undefined, vy: 40 });
  run(soft, 100, right, map);
  assert.ok(hasPerfectLanding(soft));
  const outside = createGame(map);
  run(outside, 116, right, map);
  assert.ok(outside.complete && !hasPerfectLanding(outside));
  const hard = createGame(map);
  Object.assign(hard.player, { x: 245, y: map.spawn.y - 20, ground: undefined, vy: 500 });
  run(hard, 100, right, map);
  assert.ok(hard.complete && !hasPerfectLanding(hard));
  const recovered = { ...soft, checkpointRecovered: true };
  assert.ok(recovered.complete && recovered.landingQualified && !hasPerfectLanding(recovered));
});

type Route = (typeof routes)[keyof typeof routes];

function routeControls({ route, finish }: Route): Controls[] {
  return route.flatMap(([walk, airtime, hold]) => [
    ...Array.from({ length: walk }, () => right),
    ...Array.from({ length: airtime }, (_, tick) => ({ ...right, held: tick < hold, pressed: tick === 0 })),
  ]).concat(Array.from({ length: finish }, () => right));
}

for (const [i, map] of levels.entries()) {
  test(`${map.name} completes through movement and all tokens at 30/60/90/120/144 Hz and jitter`, () => {
    const route = routes[map.id as keyof typeof routes];
    const controls = routeControls(route);
    let expected: ReturnType<typeof createGame> | undefined;
    const patterns = [30, 60, 90, 120, 144].map((rate) => [1 / rate]).concat([[0.008, 0.021, 0.015, 0.031, 0.010]]);
    for (const pattern of patterns) {
      const game = createGame(map);
      let remainder = 0;
      for (let frame = 0; game.ticks < controls.length && !game.complete; frame++) {
        remainder = advanceClock(remainder, pattern[frame % pattern.length], () => {
          simulate(game, map, controls[game.ticks], () => {});
          return game.ticks < controls.length && !game.complete;
        });
      }
      assert.ok(game.complete);
      assert.equal(game.tokens.size, 3);
      assert.equal(game.ticks, route.ticks);
      assert.ok(game.ticks <= speedTarget(i));
      assert.ok(hasPerfectLanding(game));
      if (expected) assert.deepEqual(game, expected);
      expected = game;
    }
  });
}

for (const [i, variant] of [[1, "meadow-low"], [4, "cloudbreak-low"], [7, "split-low"]] as const) {
  test(`${levels[i].name} also completes through the lower route with a token left behind`, () => {
    const game = createGame(levels[i]);
    for (const input of routeControls(routes[variant])) simulate(game, levels[i], input, () => {});
    assert.ok(game.complete);
    assert.equal(game.tokens.size, 2);
    assert.equal(game.ticks, routes[variant].ticks);
  });
}
