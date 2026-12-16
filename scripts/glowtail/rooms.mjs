import fs from "node:fs";
import assert from "node:assert/strict";
import { Client } from "@colyseus/sdk";
import { setTimeout as delay } from "node:timers/promises";

const client = () => new Client("http://127.0.0.1:3178");
const guest = () => ({ guest: crypto.randomUUID(), skin: 0 });
const report = [];
function log(...event) {
  report.push(event);
  console.log(...event);
  fs.writeFileSync(
    ".tools/glowtail/rooms.json",
    JSON.stringify(report, null, 2),
  );
}
const states = [];
function track(r) {
  const state = { r, frames: 0 };
  r.reconnection.enabled = false;
  r.onMessage("*", (kind, data) => {
    state[kind] = data;
    if (kind === "frame") state.frames++;
  });
  r.onLeave((code) => (state.closed = code));
  states.push(state);
  return state;
}
async function until(fn, ms = 4500) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() - start > ms) throw Error("Timeout " + fn);
    await delay(50);
  }
}
const act = (s, kind, id = "", value = 0) =>
  s.r.send("act", { kind, id, value });
try {
  const start = Date.now(),
    publicSeat = track(await client().joinOrCreate("timed", guest()));
  const host = track(
    await client().create("friends", { mode: "timed", ...guest() }),
  );
  const code = host.r.roomId;
  const join = async (data = guest()) =>
    track(await client().joinById(code, { ...data, code }));
  const banned = guest(),
    visitor = await join(),
    extra = await join(banned);
  await until(() => host.lobby?.members.length === 3);
  act(visitor, "start");
  await delay(350);
  assert.equal(host.lobby.phase, "waiting");
  act(visitor, "block", host.r.sessionId);
  await until(() => visitor.notice === "Player muted");
  act(host, "say", "", 3);
  await until(() => extra.reaction);
  assert.equal(visitor.reaction, undefined);
  act(visitor, "report", host.r.sessionId, 1);
  await until(() => visitor.notice === "Report received");
  act(host, "remove", extra.r.sessionId);
  await until(() => extra.closed && host.lobby.members.length === 2);
  await assert.rejects(join(banned));
  log(
    "Private management, non-host refused, block, report, kick and re-entry denial PASS",
  );
  act(host, "start");
  await until(() => host.frame && visitor.frame);
  await assert.rejects(join());
  assert.equal(visitor.frame.ranked, false);
  assert.equal(host.frame.entries.length, 14);
  assert.ok(host.frame.time >= 299);
  const token = visitor.r.reconnectionToken;
  await visitor.r.leave(false);
  await until(() => host.lobby.members.some((m) => m.away));
  await delay(1500);
  const resumed = track(await client().reconnect(token));
  await until(() => resumed.resume && resumed.frame);
  assert.equal(resumed.r.sessionId, visitor.r.sessionId);
  const rotated = resumed.r.reconnectionToken;
  assert.notEqual(token, rotated);
  await resumed.r.leave(false);
  await until(() => host.lobby.members.some((m) => m.away));
  await assert.rejects(client().reconnect(token));
  log(
    "Timed Friends Room, late join refused, grace period, same session and token replay denial PASS",
  );
  const dropped = Date.now();
  await until(() => host.lobby.members.length === 1, 18000);
  assert.ok(Date.now() - dropped > 13900);
  await assert.rejects(client().reconnect(rotated));
  assert.ok(host.frame.entries.find((e) => e.id === visitor.r.sessionId).dead);
  log(
    "Grace timeout removes client and eliminates disconnected serpent",
    Date.now() - dropped,
  );
  act(host, "close");
  await until(() => host.closed);
  await until(() => publicSeat.frame, 18000);
  const ms = Date.now() - start;
  assert.equal(publicSeat.frame.ranked, false);
  assert.ok(ms > 29500 && ms < 33000);
  log("Public Timed UNRANKED with one guest started after ms", ms);
  await publicSeat.r.leave();
  const full = track(
    await client().create("friends", { mode: "endless", ...guest() }),
  );
  const others = [];
  const add = () =>
    client().joinById(full.r.roomId, { ...guest(), code: full.r.roomId });
  for (let i = 1; i < 24; i++) others.push(track(await add()));
  await until(() => full.lobby?.members.length === 24);
  await assert.rejects(add());
  act(full, "start");
  await until(() => others.every((o) => o.frame) && full.frame);
  assert.equal(full.frame.entries.length, 24);
  assert.equal(full.frame.entries.filter((e) => e.ai).length, 0);
  const before = full.frame.tick,
    frames = full.frames,
    t = performance.now();
  await delay(5000);
  const seconds = (performance.now() - t) / 1000;
  log(
    "24 real clients, 25th denied, measured Hz",
    (full.frame.tick - before) / seconds,
    (full.frames - frames) / seconds,
  );
  assert.ok(
    (full.frame.tick - before) / seconds > 28 &&
      (full.frames - frames) / seconds > 18,
  );
  await full.r.leave();
  await until(() => others[0].lobby.host === others[0].r.sessionId);
  act(others[0], "close");
  await until(() => others.every((o) => o.closed));
  log("Automatic host transfer and full room closure PASS");
} finally {
  await Promise.allSettled(
    states.filter((s) => !s.closed).map((s) => s.r.leave()),
  );
}
