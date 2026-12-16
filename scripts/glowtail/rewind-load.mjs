// Loopback only. Two independent Node processes keep the client load out of
// server CPU and RSS. TCP shapers delay both directions, including WS pongs.
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { delayedLoopback } from "./loopback-delay.mjs";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";
import assert from "node:assert/strict";
import WebSocket from "ws";
globalThis.WebSocket = WebSocket;
const { Client } = await import("@colyseus/sdk");
const require = createRequire(import.meta.url);
require("tsx/cjs");
const {
  CollisionArena,
  candidateWindowMs,
} = require("../../server/glowtail/collision-room.ts");
const { Arena } = require("../../server/glowtail/arena.ts");
const { Metrics } = require("../../lib/glowtail/metrics.ts");
const { World } = require("../../lib/glowtail/core.ts");
const { OnlineMotion } = require("../../components/glowtail/motion.ts");
const candidate = process.argv[2] === "candidate",
  host = "127.0.0.1",
  port = 3195;
assert.ok(["baseline", "candidate"].includes(process.argv[2]));
const duration = Number(process.argv[3] || 32);
assert.ok(duration >= 15 && duration <= 90);
if (process.argv[4] === "server") {
  process.once("disconnect", () => process.exit(0));
  const { Server } = require("@colyseus/core"),
    { WebSocketTransport } = require("@colyseus/ws-transport");
  const samples = new Metrics(4000);
  let room;
  class Observed extends (candidate ? CollisionArena : Arena) {
    world = new World(170927);
    advance() {
      const at = performance.now();
      super.advance();
      room = this;
      if (this.phase === "playing")
        samples.record("stepMs", performance.now() - at);
    }
    endLife(s, m) {
      if (!m.away && s.cause !== "Retired")
        process.send({
          id: s.id,
          at: Date.now(),
          x: s.x,
          y: s.y,
          reason: s.cause,
        });
      super.endLife(s, m);
    }
  }
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({
      perMessageDeflate: {
        clientNoContextTakeover: true,
        concurrencyLimit: 4,
        zlibDeflateOptions: { level: 2, memLevel: 6 },
      },
    }),
  });
  server.define("friends", Observed);
  await server.listen(port, host);
  process.send("ready");
  let t,
    cpu,
    peak = 0,
    timer;
  process.on("message", (m) => {
    if (m === "start") {
      cpu = process.cpuUsage();
      t = performance.now();
      timer = setInterval(() => {
        peak = Math.max(peak, process.memoryUsage.rss());
      }, 100);
      return;
    }
    clearInterval(timer);
    const usage = process.cpuUsage(cpu),
      sec = (performance.now() - t) / 1000;
    process.send({
      server: {
        sec,
        cpuSeconds: (usage.user + usage.system) / 1e6,
        meanCores: (usage.user + usage.system) / 1e6 / sec,
        peakRssMiB: peak / 1048576,
        ...samples.report(),
        history: room.history?.stats,
      },
    });
  });
} else {
  const child = fork(
    fileURLToPath(import.meta.url),
    [process.argv[2], String(duration), "server"],
    { silent: true },
  );
  child.stderr.on("data", (s) => process.stderr.write(s));
  child.stdout.resume();
  const clients = [],
    proxies = [],
    errors = [];
  const metrics = new Metrics(50000),
    verdicts = new Map();
  let active = false,
    start,
    timer,
    draw,
    pulse;
  const groups = [
    [50, 50],
    [150, 150],
    [100, 250],
    [50, 300],
    [50, 500],
    [50, 700],
    [50, 900],
    [50, 50],
    [150, 150],
    [100, 250],
    [50, 300],
    [150, 150],
  ].flat();
  const traces = groups.map(() => new Metrics(3000));
  const delayFor = (rtt) => {
    if (rtt <= 300) return rtt / 2;
    const t = (performance.now() - start) / 1000;
    return active &&
      ((t > 4 && t < 6) || (t > 13 && t < 15) || (t > 23 && t < 25))
      ? rtt / 2
      : 25;
  };
  async function proxy(rtt) {
    const listener = await delayedLoopback(port, 0, () => delayFor(rtt));
    proxies.push(listener);
    return listener.origin;
  }
  const ready = once(child, "message");
  const summary = new Promise((resolve) =>
    child.on("message", (m) => {
      if (m.id) {
        if (!verdicts.has(m.id)) verdicts.set(m.id, []);
        verdicts.get(m.id).push(m);
      }
      if (m.server) resolve(m.server);
    }),
  );
  async function join(i, code) {
    const sdk = new Client(await proxy(groups[i]));
    const options = {
      guest: crypto.randomUUID(),
      code,
      skin: 0,
      mode: "endless",
      smooth: 2,
    };
    const r = code
      ? await sdk.joinById(code, options)
      : await sdk.create("friends", options);
    r.reconnection.enabled = false;
    const motion = new OnlineMotion();
    const u = {
      i,
      r,
      motion,
      seq: 0,
      frames: 0,
      lastTick: 0,
      entries: [],
      a: 0,
      b: false,
    };
    clients[i] = u;
    r.onLeave(() => {
      if (active) errors.push("drop");
    });
    r.onError(() => errors.push("socket"));
    r.onMessage("*", (type, f) => {
      if (type === "born") {
        motion.reset();
        u.pos = undefined;
        u.lastPose = undefined;
        return;
      }
      if (type === "death") {
        u.dead = Date.now();
        u.deathPose = u.lastPose;
        motion.eliminated();
        u.pos = undefined;
        return;
      }
      if (type !== "frame") return;
      if (f.ranked) errors.push("ranked");
      u.entries = f.entries || u.entries;
      u.pos = motion.ingest(f, r.sessionId, u.entries, performance.now());
      if (!active) return;
      u.firstTick ??= f.tick;
      u.lastTick = f.tick;
      u.frames++;
    });
  }
  try {
    await ready;
    await join(0);
    const room = clients[0].r.roomId;
    for (let i = 1; i < 24; i += 5)
      await Promise.all(
        Array.from({ length: Math.min(5, 24 - i) }, (_, j) =>
          join(i + j, room),
        ),
      );
    assert.ok(clients.every((u) => u.r.roomId === room));
    await sleep(1700);
    child.send("start");
    active = true;
    start = performance.now();
    clients[0].r.send("act", { kind: "start" });
    pulse = setInterval(() => {
      for (const u of clients)
        if (!u.wait) {
          u.wait = true;
          u.r.ping((ms) => {
            u.wait = false;
            u.motion.link.ping(ms);
            traces[u.i].record("rttMs", ms);
          });
        }
    }, 800);
    timer = setInterval(() => {
      const t = (performance.now() - start) / 1000;
      for (const u of clients) {
        const { i, pos: p } = u;
        if (!p) continue;
        // Alternate tight turns with converging paths. Same control law on
        // each server, independent starts, no modifications to world state.
        const d =
          t % 9 < 4
            ? i + t * (i % 2 ? 1.8 : -1.8)
            : Math.atan2(2200 - p.y, 3200 - p.x);
        u.a = Math.atan2(Math.sin(d), Math.cos(d));
        u.b = (i + t) % 10 < 3;
        const cmd = { n: ++u.seq, a: u.a, b: u.b };
        u.motion.send({ ...cmd, at: performance.now() });
        u.r.send("move", { ...cmd, at: Date.now() });
      }
    }, 36);
    draw = setInterval(() => {
      for (const u of clients) {
        const rendered = u.motion.paint(performance.now(), u.a, u.b);
        const pose = rendered?.bodies.find((s) => s.id === u.r.sessionId);
        if (pose) u.lastPose = pose;
        if (u.dead && !pose) {
          const verdict = verdicts.get(u.r.sessionId)?.shift();
          if (!verdict) {
            errors.push("unmatched");
            u.dead = 0;
            continue;
          }
          const visible = Date.now() - verdict.at;
          for (const meter of [metrics, traces[u.i]]) {
            meter.record("deathToPaintMs", visible);
            meter.record("deathToMessageMs", u.dead - verdict.at);
            if (u.deathPose)
              meter.record(
                "headErrorUnits",
                Math.hypot(
                  u.deathPose.x - verdict.x,
                  u.deathPose.y - verdict.y,
                ),
              );
          }
          u.dead = 0;
        }
      }
    }, 1000 / 60);
    await sleep(duration * 1000);
    active = false;
    clearInterval(timer);
    clearInterval(draw);
    clearInterval(pulse);
    child.send("end");
    const server = await summary;
    const mean = (f) => clients.reduce((n, u) => n + f(u), 0) / clients.length;
    const data = {
      mode: process.argv[2],
      duration,
      server,
      players: clients.length,
      errors,
      meanHz: mean((u) => (u.lastTick - u.firstTick) / duration),
      meanSyncHz: mean((u) => u.frames / duration),
      ...metrics.report(),
      clients: clients.map((u) => ({
        rttProfile: groups[u.i],
        frames: u.frames,
        ...traces[u.i].report(),
      })),
    };
    fs.mkdirSync(".tools/glowtail", { recursive: true });
    fs.writeFileSync(
      ".tools/glowtail/rewind-load-" + process.argv[2] + ".json",
      JSON.stringify(data, null, 2),
    );
    console.log(JSON.stringify({ ...data, clients: undefined }));
    assert.ok(
      data.players === 24 &&
        data.meanHz > 29 &&
        data.meanSyncHz > 19 &&
        data.deathToPaintMs.n >= 10,
    );
    assert.deepEqual(errors, []);
    if (candidate)
      assert.ok(
        server.history.accepted > 0 &&
          server.history.maxAgeMs <= candidateWindowMs + 0.001,
      );
  } finally {
    active = false;
    clearInterval(timer);
    clearInterval(draw);
    clearInterval(pulse);
    await Promise.allSettled(clients.filter(Boolean).map((u) => u.r.leave()));
    for (const l of proxies) l.close();
    child.kill();
  }
}
