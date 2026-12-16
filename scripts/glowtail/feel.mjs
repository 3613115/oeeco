// Exercise the live room through the public SDK. No access to server internals.
import { Client } from "@colyseus/sdk";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";
const root = "http://127.0.0.1:3178";
const client = new Client(root);
const room = await client.create("friends", {
  guest: crypto.randomUUID(),
  mode: "endless",
  skin: 0,
});
const records = [];
let seq = 0,
  frame,
  deaths = 0;
room.onMessage("*", (type, msg) => {
  if (type === "death") deaths++;
  if (type !== "frame") return;
  const body = msg.bodies[msg.ids.indexOf(room.sessionId)];
  frame = body
    ? {
        tick: msg.tick,
        a: body[2],
        x: body[0],
        y: body[1],
        mass: body[3],
        running: body[4],
        energy: msg.energy,
        locked: msg.exhausted,
      }
    : null;
});
async function until(fn, limit = 3500) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > limit) throw Error("Timeout " + fn);
    await sleep(15);
  }
}
function send(a, b, extra = {}) {
  room.send("move", {
    n: ++seq,
    a: Math.atan2(Math.sin(a), Math.cos(a)),
    b,
    at: Date.now(),
    ...extra,
  });
}
try {
  room.send("act", { kind: "start" });
  await until(() => frame);
  assert.equal(frame.energy, 100);
  send(frame.a, true, { mass: 20000, energy: 9999, speed: 2000 });
  await sleep(150);
  assert.equal(frame.energy, 100);
  assert.equal(frame.running, 0);
  assert.ok(frame.mass < 500);
  // Reverse repeatedly in a small space. A roaming rival can end a life,
  // in which case a new trial begins on the normal safe respawn.
  for (let attempt = 0; attempt < 4; attempt++) {
    await until(() => frame && frame.energy === 100, 4500);
    records.length = 0;
    const started = frame.tick,
      a = frame.a,
      life = deaths;
    let first;
    while (deaths === life && frame && frame.tick - started < 430) {
      const elapsed = frame.tick - started;
      if (frame.running && first === undefined)
        first = Math.round(frame.tick - (100 - frame.energy) * 0.9 + 1);
      if (first !== undefined) records.push(frame);
      if (first !== undefined && frame.tick - first >= 392) break;
      // Leave the last frame for the restart command. The server accepts
      // just one control update per simulation tick.
      send(a + Math.PI * Math.floor(elapsed / 6), elapsed < 150);
      const old = frame;
      await until(() => frame !== old);
    }
    if (deaths !== life || !frame) continue;
    assert.ok(first !== undefined && records.length > 200);
    for (const [i, s] of records.entries()) {
      const t = s.tick - first + 1;
      const expected =
        t <= 90 ? 100 - (100 * t) / 90 : Math.min(100, (t - 90) / 3);
      assert.ok(Math.abs(s.energy - expected) < 0.01);
      assert.equal(s.running, Number(t <= 90));
      if (t > 90 && t < 142) assert.equal(s.locked, true);
      if (i) assert.ok(s.mass >= records[i - 1].mass);
    }
    assert.equal(frame.energy, 100);
    assert.equal(frame.locked, false);
    const last = frame;
    send(frame.a, true);
    await until(() => frame?.running);
    const evidence = {
      frames: records.length,
      boostTicks: 90,
      rechargeTicks: 300,
      heldWhileEmpty: true,
      before: records[0],
      after: last,
      refired: frame,
      rejectedOverride: true,
      attempts: attempt + 1,
    };
    console.log(evidence);
    fs.writeFileSync(
      ".tools/glowtail/feel.json",
      JSON.stringify(evidence, null, 2),
    );
    break;
  }
  assert.ok(records.at(-1)?.energy === 100 && records.length > 200);
} finally {
  await room.leave();
}
