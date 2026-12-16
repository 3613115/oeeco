import { Client } from "@colyseus/sdk";
import { setTimeout as delay } from "node:timers/promises";
import fs from "node:fs";
import assert from "node:assert/strict";

// Use two real public seats. Each controller reads only its own head in the
// received frames. Aim the two towards one another through ordinary inputs.
const candidate = process.argv.includes("--smooth");
const join = async () => {
  const room = await new Client(
    candidate ? "http://127.0.0.1:3190" : "http://127.0.0.1:3178",
  ).joinOrCreate("endless", {
    guest: crypto.randomUUID(),
    skin: 0,
    smooth: candidate ? 2 : undefined,
  });
  const seat = { room, n: 0, restarts: 0, deaths: [] };
  room.onMessage("*", (kind, p) => {
    if (kind === "frame") {
      const body = p.bodies[p.ids.indexOf(room.sessionId)];
      seat.head = body?.slice(0, 2);
      if (body?.[4]) seat.boostTick = p.tick;
      if (p.entries) seat.entries = p.entries;
      seat.frame = p;
      if (p.bursts?.some((event) => event.id === room.sessionId)) {
        seat.impact = {
          ids: p.bursts.map((event) => event.id),
          mass: p.bursts.find((event) => event.id === room.sessionId).mass,
          rewards: (
            p.food ||
            p.pickups?.add.filter((_, i) => i % 5 !== 0) ||
            []
          ).filter((_, i, food) => i % 4 === 3 && food[i - 1] === 3),
        };
      }
    }
    if (kind === "death")
      seat.deaths.push({
        cause: p.cause,
        tick: seat.frame?.tick,
        peak: p.peak,
      });
    if (kind === "born") seat.restarts++;
  });
  return seat;
};
const a = await join(),
  b = await join();
try {
  assert.equal(a.room.roomId, b.room.roomId);
  const time = Date.now();
  while (Date.now() - time < 95000) {
    if (a.head && b.head) {
      for (const [self, other] of [
        [a, b],
        [b, a],
      ]) {
        const direction = Math.atan2(
          other.head[1] - self.head[1],
          other.head[0] - self.head[0],
        );
        self.room.send("move", {
          n: ++self.n,
          a: direction,
          b:
            !candidate ||
            Math.hypot(
              other.head[1] - self.head[1],
              other.head[0] - self.head[0],
            ) < 1200,
          at: Date.now(),
        });
      }
    }
    if (
      a.deaths.at(-1)?.cause === "Head to head" &&
      b.deaths.at(-1)?.cause === "Head to head" &&
      Math.abs(a.deaths.at(-1).tick - b.deaths.at(-1).tick) <= 2
    )
      break;
    await delay(50);
  }
  const t = Date.now();
  for (const s of [a, b]) assert.equal(s.deaths.at(-1)?.cause, "Head to head");
  await delay(250);
  assert.ok(!a.head && !b.head);
  for (const seat of [a, b]) {
    assert.ok(seat.impact?.ids.includes(a.room.sessionId));
    assert.ok(seat.impact.ids.includes(b.room.sessionId));
    assert.equal(seat.impact.mass, seat.deaths.at(-1).peak);
    assert.ok(seat.impact.rewards.length > 0);
    assert.ok(seat.impact.rewards.every((n) => Number.isInteger(n) && n > 0));
  }
  while (!a.head || !b.head) {
    if (Date.now() - t > 4000) throw Error("No respawn");
    await delay(30);
  }
  const summary = {
    deaths: [a.deaths, b.deaths],
    inputs: [a.n, b.n],
    deathMass: [a.impact.mass, b.impact.mass],
    visibleOrbs: [a.impact.rewards.length, b.impact.rewards.length],
    energyAfter: [a.frame.energy, b.frame.energy],
    reentryMs: Date.now() - t,
    massAfter: [a, b].map(
      (s) => s.entries.find((e) => e.id === s.room.sessionId).mass,
    ),
    ticksSinceBoost: [a, b].map((s) => s.deaths.at(-1).tick - s.boostTick),
  };
  assert.ok(summary.reentryMs >= 1800 && summary.reentryMs < 3300);
  assert.deepEqual(summary.energyAfter, [100, 100]);
  console.log(summary);
  fs.writeFileSync(
    candidate
      ? ".tools/glowtail/candidate-collision.json"
      : ".tools/glowtail/collision.json",
    JSON.stringify(summary, null, 2),
  );
} finally {
  await Promise.all([a.room.leave(), b.room.leave()]);
}
